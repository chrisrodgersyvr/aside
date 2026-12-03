import {
	BucketAlreadyExists,
	BucketAlreadyOwnedByYou,
	CreateBucketCommand,
	DeleteBucketPolicyCommand,
	GetBucketPolicyCommand,
	PutBucketPolicyCommand,
	type S3Client,
} from "@aws-sdk/client-s3";

type PolicyStatement = {
	Sid?: string;
	Effect?: string;
	Principal?: unknown;
	Action?: string | string[];
	Resource?: string | string[];
	Condition?: unknown;
};

type BucketPolicy = {
	Version?: string;
	Statement?: PolicyStatement | PolicyStatement[];
};

const asList = (value: string | string[] | undefined) =>
	value === undefined ? [] : Array.isArray(value) ? value : [value];

const isAnonymousPrincipal = (principal: unknown) => {
	if (principal === "*") return true;
	if (principal && typeof principal === "object" && "AWS" in principal) {
		const aws = (principal as { AWS: unknown }).AWS;
		return aws === "*" || (Array.isArray(aws) && aws.includes("*"));
	}
	return false;
};

// Matches only the bucket-wide public read that older Cap builds installed on
// startup (issue #4406). Custom statements with conditions or narrower
// resources are left alone.
export const isLegacyPublicReadStatement = (
	statement: PolicyStatement,
	bucket: string,
) =>
	statement.Effect === "Allow" &&
	statement.Condition === undefined &&
	isAnonymousPrincipal(statement.Principal) &&
	asList(statement.Action).length > 0 &&
	asList(statement.Action).every((a) => a === "s3:GetObject") &&
	asList(statement.Resource).length > 0 &&
	asList(statement.Resource).every((r) => r === `arn:aws:s3:::${bucket}/*`);

export const stripLegacyPublicRead = (
	policy: BucketPolicy,
	bucket: string,
): { changed: boolean; remaining: PolicyStatement[] } => {
	const statements = Array.isArray(policy.Statement)
		? policy.Statement
		: policy.Statement
			? [policy.Statement]
			: [];
	const remaining = statements.filter(
		(s) => !isLegacyPublicReadStatement(s, bucket),
	);
	return { changed: remaining.length !== statements.length, remaining };
};

const errorName = (error: unknown) =>
	error && typeof error === "object" && "name" in error
		? String((error as { name: unknown }).name)
		: "";

export type EnsurePrivateBucketResult = {
	created: boolean;
	removedLegacyPublicRead: boolean;
};

// Creating the bucket never grants anonymous access. Every read goes through
// a presigned, expiring URL handed out after the app's access check.
export async function ensurePrivateBucket(
	client: Pick<S3Client, "send">,
	bucket: string,
): Promise<EnsurePrivateBucketResult> {
	let created = false;
	try {
		await client.send(new CreateBucketCommand({ Bucket: bucket }));
		created = true;
	} catch (error) {
		if (
			!(error instanceof BucketAlreadyOwnedByYou) &&
			!(error instanceof BucketAlreadyExists) &&
			errorName(error) !== "BucketAlreadyOwnedByYou"
		) {
			throw error;
		}
	}

	let policy: BucketPolicy | null = null;
	try {
		const result = await client.send(
			new GetBucketPolicyCommand({ Bucket: bucket }),
		);
		policy = result.Policy ? (JSON.parse(result.Policy) as BucketPolicy) : null;
	} catch (error) {
		if (errorName(error) === "NoSuchBucketPolicy") {
			return { created, removedLegacyPublicRead: false };
		}
		throw error;
	}

	if (!policy) return { created, removedLegacyPublicRead: false };

	const { changed, remaining } = stripLegacyPublicRead(policy, bucket);
	if (!changed) return { created, removedLegacyPublicRead: false };

	if (remaining.length === 0) {
		await client.send(new DeleteBucketPolicyCommand({ Bucket: bucket }));
	} else {
		await client.send(
			new PutBucketPolicyCommand({
				Bucket: bucket,
				Policy: JSON.stringify({ ...policy, Statement: remaining }),
			}),
		);
	}

	return { created, removedLegacyPublicRead: true };
}
