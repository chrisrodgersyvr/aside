import {
	BucketAlreadyOwnedByYou,
	CreateBucketCommand,
	DeleteBucketCommand,
	DeleteBucketPolicyCommand,
	DeleteObjectCommand,
	GetBucketPolicyCommand,
	GetObjectCommand,
	PutBucketPolicyCommand,
	PutObjectCommand,
	S3Client,
} from "@aws-sdk/client-s3";
import { getSignedUrl } from "@aws-sdk/s3-request-presigner";
import { describe, expect, it } from "vitest";
import {
	ensurePrivateBucket,
	isLegacyPublicReadStatement,
	stripLegacyPublicRead,
} from "@/lib/s3-bucket-init";

const legacyStatement = {
	Effect: "Allow",
	Principal: "*",
	Action: ["s3:GetObject"],
	Resource: ["arn:aws:s3:::cap/*"],
};

type Sent = { name: string; input: unknown };

const fakeClient = (opts: {
	createError?: unknown;
	policy?: string | null;
}) => {
	const sent: Sent[] = [];
	return {
		sent,
		client: {
			send: async (command: {
				constructor: { name: string };
				input: unknown;
			}) => {
				sent.push({ name: command.constructor.name, input: command.input });
				if (command instanceof CreateBucketCommand && opts.createError) {
					throw opts.createError;
				}
				if (command instanceof GetBucketPolicyCommand) {
					if (opts.policy === null || opts.policy === undefined) {
						throw Object.assign(new Error("none"), {
							name: "NoSuchBucketPolicy",
						});
					}
					return { Policy: opts.policy };
				}
				return {};
			},
		} as unknown as Pick<S3Client, "send">,
	};
};

describe("isLegacyPublicReadStatement", () => {
	it("matches the bucket-wide anonymous read older builds installed", () => {
		expect(isLegacyPublicReadStatement(legacyStatement, "cap")).toBe(true);
		expect(
			isLegacyPublicReadStatement(
				{ ...legacyStatement, Principal: { AWS: ["*"] } },
				"cap",
			),
		).toBe(true);
	});

	it("leaves custom statements alone", () => {
		expect(
			isLegacyPublicReadStatement(
				{ ...legacyStatement, Resource: ["arn:aws:s3:::cap/public/*"] },
				"cap",
			),
		).toBe(false);
		expect(
			isLegacyPublicReadStatement(
				{ ...legacyStatement, Condition: { IpAddress: {} } },
				"cap",
			),
		).toBe(false);
		expect(
			isLegacyPublicReadStatement(
				{ ...legacyStatement, Principal: { AWS: "arn:aws:iam::1:root" } },
				"cap",
			),
		).toBe(false);
	});
});

describe("stripLegacyPublicRead", () => {
	it("keeps other statements", () => {
		const other = { ...legacyStatement, Resource: "arn:aws:s3:::cap/x/*" };
		const result = stripLegacyPublicRead(
			{ Statement: [legacyStatement, other] },
			"cap",
		);
		expect(result.changed).toBe(true);
		expect(result.remaining).toEqual([other]);
	});
});

describe("ensurePrivateBucket", () => {
	it("never installs a policy when it creates a new bucket", async () => {
		const { client, sent } = fakeClient({ policy: null });
		const result = await ensurePrivateBucket(client, "cap");
		expect(result).toEqual({ created: true, removedLegacyPublicRead: false });
		expect(sent.map((s) => s.name)).not.toContain("PutBucketPolicyCommand");
	});

	it("treats a duplicate-create success the same as a new bucket (RustFS, AWS us-east-1)", async () => {
		const { client, sent } = fakeClient({ policy: null });
		await ensurePrivateBucket(client, "cap");
		await ensurePrivateBucket(client, "cap");
		expect(sent.map((s) => s.name)).not.toContain("PutBucketPolicyCommand");
	});

	it("removes the legacy public read on an existing bucket", async () => {
		const { client, sent } = fakeClient({
			createError: new BucketAlreadyOwnedByYou({
				message: "exists",
				$metadata: {},
			}),
			policy: JSON.stringify({
				Version: "2012-10-17",
				Statement: [legacyStatement],
			}),
		});
		const result = await ensurePrivateBucket(client, "cap");
		expect(result.removedLegacyPublicRead).toBe(true);
		expect(sent.map((s) => s.name)).toContain("DeleteBucketPolicyCommand");
	});

	it("rewrites, not deletes, a policy that has custom statements", async () => {
		const custom = {
			Effect: "Allow",
			Principal: { AWS: "arn:aws:iam::1:root" },
			Action: "s3:PutObject",
			Resource: "arn:aws:s3:::cap/*",
		};
		const { client, sent } = fakeClient({
			policy: JSON.stringify({ Statement: [legacyStatement, custom] }),
		});
		await ensurePrivateBucket(client, "cap");
		const put = sent.find((s) => s.name === "PutBucketPolicyCommand");
		expect(put).toBeDefined();
		const written = JSON.parse((put?.input as { Policy: string }).Policy);
		expect(written.Statement).toEqual([custom]);
		expect(sent.map((s) => s.name)).not.toContain("DeleteBucketPolicyCommand");
	});

	it("rethrows unexpected create errors", async () => {
		const { client } = fakeClient({ createError: new Error("boom") });
		await expect(ensurePrivateBucket(client, "cap")).rejects.toThrow("boom");
	});
});

// Runs against the local MinIO from local/docker-compose.yml when
// VIDEO_LOCAL_S3_ENDPOINT is set, e.g. http://localhost:9100.
const endpoint = process.env.VIDEO_LOCAL_S3_ENDPOINT;

describe.skipIf(!endpoint)(
	"ensurePrivateBucket against real S3 storage",
	() => {
		it("blocks unsigned reads and allows presigned ones", async () => {
			const client = new S3Client({
				endpoint,
				region: "us-east-1",
				forcePathStyle: true,
				credentials: {
					accessKeyId: process.env.VIDEO_LOCAL_S3_KEY ?? "video-local",
					secretAccessKey:
						process.env.VIDEO_LOCAL_S3_SECRET ?? "video-local-secret",
				},
			});
			const bucket = `test-private-${Date.now()}`;
			const key = "user/video/result.mp4";

			await client.send(new CreateBucketCommand({ Bucket: bucket }));
			try {
				await client.send(
					new PutBucketPolicyCommand({
						Bucket: bucket,
						Policy: JSON.stringify({
							Version: "2012-10-17",
							Statement: [
								{
									...legacyStatement,
									Resource: [`arn:aws:s3:::${bucket}/*`],
								},
							],
						}),
					}),
				);
				await client.send(
					new PutObjectCommand({ Bucket: bucket, Key: key, Body: "private" }),
				);

				const before = await fetch(`${endpoint}/${bucket}/${key}`);
				expect(before.status).toBe(200);

				const first = await ensurePrivateBucket(client, bucket);
				expect(first.removedLegacyPublicRead).toBe(true);
				const second = await ensurePrivateBucket(client, bucket);
				expect(second).toEqual({
					created: false,
					removedLegacyPublicRead: false,
				});

				const unsigned = await fetch(`${endpoint}/${bucket}/${key}`);
				expect(unsigned.status).toBe(403);

				const signedUrl = await getSignedUrl(
					client,
					new GetObjectCommand({ Bucket: bucket, Key: key }),
					{ expiresIn: 60 },
				);
				const signed = await fetch(signedUrl);
				expect(signed.status).toBe(200);
				expect(await signed.text()).toBe("private");

				const ranged = await fetch(signedUrl, {
					headers: { Range: "bytes=0-2" },
				});
				expect(ranged.status).toBe(206);
			} finally {
				await client
					.send(new DeleteObjectCommand({ Bucket: bucket, Key: key }))
					.catch(() => undefined);
				await client
					.send(new DeleteBucketPolicyCommand({ Bucket: bucket }))
					.catch(() => undefined);
				await client.send(new DeleteBucketCommand({ Bucket: bucket }));
			}
		});
	},
);
