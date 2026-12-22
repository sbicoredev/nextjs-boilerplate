import "server-only";

import {
  DeleteObjectsCommand,
  GetObjectCommand,
  ListObjectsV2Command,
  NoSuchKey,
  PutObjectCommand,
  S3Client,
} from "@aws-sdk/client-s3";

import { serverEnv } from "~/env/server";

export const isStorageConfigured = () =>
  Boolean(
    serverEnv.S3_BUCKET &&
      serverEnv.S3_ACCESS_KEY_ID &&
      serverEnv.S3_SECRET_ACCESS_KEY
  );

let client: S3Client | undefined;

// Built on first use so builds and apps without storage need no credentials.
function getStorage() {
  if (!isStorageConfigured()) {
    throw new Error("Object storage is not configured (see S3_* variables).");
  }
  client ??= new S3Client({
    // The fallback matters when env validation (and its defaults) is skipped.
    region: serverEnv.S3_REGION ?? "us-east-1",
    credentials: {
      accessKeyId: serverEnv.S3_ACCESS_KEY_ID as string,
      secretAccessKey: serverEnv.S3_SECRET_ACCESS_KEY as string,
    },
    // Self-hosted services and R2 are addressed as <endpoint>/<bucket>.
    ...(serverEnv.S3_ENDPOINT && {
      endpoint: serverEnv.S3_ENDPOINT,
      forcePathStyle: true,
    }),
    // Not every S3-compatible service supports the newer default checksums.
    requestChecksumCalculation: "WHEN_REQUIRED",
    responseChecksumValidation: "WHEN_REQUIRED",
  });
  return { client, bucket: serverEnv.S3_BUCKET as string };
}

export async function putObject(
  key: string,
  body: Uint8Array,
  contentType: string
) {
  const storage = getStorage();
  await storage.client.send(
    new PutObjectCommand({
      Bucket: storage.bucket,
      Key: key,
      Body: body,
      ContentType: contentType,
    })
  );
}

/** `null` when there is no such object. */
export async function getObject(key: string): Promise<Uint8Array | null> {
  const storage = getStorage();
  try {
    const result = await storage.client.send(
      new GetObjectCommand({ Bucket: storage.bucket, Key: key })
    );
    return (await result.Body?.transformToByteArray()) ?? null;
  } catch (error) {
    if (error instanceof NoSuchKey) {
      return null;
    }
    throw error;
  }
}

/** Deletes every object under `prefix`, except `keep`. */
export async function deleteByPrefix(prefix: string, keep?: string) {
  const storage = getStorage();
  const listed = await storage.client.send(
    new ListObjectsV2Command({ Bucket: storage.bucket, Prefix: prefix })
  );
  const stale = (listed.Contents ?? [])
    .map(({ Key }) => Key)
    .filter((key): key is string => Boolean(key) && key !== keep);
  if (stale.length === 0) {
    return;
  }
  await storage.client.send(
    new DeleteObjectsCommand({
      Bucket: storage.bucket,
      Delete: { Objects: stale.map((Key) => ({ Key })) },
    })
  );
}
