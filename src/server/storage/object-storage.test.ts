// @vitest-environment node
import { DeleteObjectsCommand, NoSuchKey, S3Client } from "@aws-sdk/client-s3";
import { beforeEach, describe, expect, it, vi } from "vitest";

import {
  deleteByPrefix,
  getObject,
  isStorageConfigured,
  putObject,
} from "./object-storage";

const env = vi.hoisted(() => ({
  S3_BUCKET: "avatars" as string | undefined,
  S3_ACCESS_KEY_ID: "key",
  S3_SECRET_ACCESS_KEY: "secret",
  S3_ENDPOINT: "http://localhost:7070",
}));

vi.mock("~/env/server", () => ({ serverEnv: env }));

const send = vi.spyOn(S3Client.prototype, "send");

beforeEach(() => {
  send.mockReset();
  env.S3_BUCKET = "avatars";
});

describe("object storage", () => {
  it("is off until a bucket and both keys are set", async () => {
    env.S3_BUCKET = undefined;
    expect(isStorageConfigured()).toBe(false);
    await expect(putObject("k", new Uint8Array(), "x/y")).rejects.toThrow(
      "not configured"
    );
  });

  it("returns null for a missing object and throws other errors", async () => {
    send.mockRejectedValueOnce(
      new NoSuchKey({ message: "missing", $metadata: {} })
    );
    expect(await getObject("k")).toBeNull();
    send.mockRejectedValueOnce(new Error("backend down"));
    await expect(getObject("k")).rejects.toThrow("backend down");
  });

  it("deletes everything under a prefix except the file to keep", async () => {
    send.mockResolvedValueOnce({
      Contents: [{ Key: "p/old" }, { Key: "p/new" }],
    } as never);
    send.mockResolvedValueOnce({} as never);
    await deleteByPrefix("p/", "p/new");
    const command = send.mock.calls[1]?.[0] as DeleteObjectsCommand;
    expect(command).toBeInstanceOf(DeleteObjectsCommand);
    expect(command.input.Delete?.Objects).toEqual([{ Key: "p/old" }]);
  });

  it("sends no delete request when there is nothing stale", async () => {
    send.mockResolvedValueOnce({ Contents: [{ Key: "p/new" }] } as never);
    await deleteByPrefix("p/", "p/new");
    expect(send).toHaveBeenCalledTimes(1);
  });
});
