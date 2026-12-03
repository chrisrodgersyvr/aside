import {
	CreateBucketCommand,
	HeadBucketCommand,
	PutBucketCorsCommand,
	S3Client,
} from "@aws-sdk/client-s3";

const origin = process.env.WEB_URL;
const client = new S3Client({
	region: process.env.CAP_AWS_REGION,
	endpoint: process.env.S3_INTERNAL_ENDPOINT,
	forcePathStyle: true,
	credentials: {
		accessKeyId: process.env.CAP_AWS_ACCESS_KEY,
		secretAccessKey: process.env.CAP_AWS_SECRET_KEY,
	},
});
const Bucket = process.env.CAP_AWS_BUCKET;
try {
	await client.send(new HeadBucketCommand({ Bucket }));
} catch {
	await client.send(new CreateBucketCommand({ Bucket }));
}
await client.send(
	new PutBucketCorsCommand({
		Bucket,
		CORSConfiguration: {
			CORSRules: [
				{
					AllowedOrigins: [origin, "http://localhost:3100"],
					AllowedMethods: ["GET", "PUT", "POST", "HEAD"],
					AllowedHeaders: ["*"],
					ExposeHeaders: ["ETag"],
					MaxAgeSeconds: 3600,
				},
			],
		},
	}),
);
console.log("bucket ready:", Bucket);
