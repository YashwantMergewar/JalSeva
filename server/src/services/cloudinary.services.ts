import { cloudinary } from "../config/cloudinary.js";
import type { FileType } from "../generated/prisma/enums.js";

interface UploadResult {
  publicId: string;
  secureUrl: string;
  resourceType: string;
  format: string;
  bytes: number;
  originalFilename: string;
  fileType: FileType;
}

function getFileType(mimetype: string): FileType {
  if (mimetype.startsWith("image/")) return "IMAGE";
  if (mimetype.startsWith("video/")) return "VIDEO";
  if (mimetype === "application/pdf") return "PDF";
  return "DOCUMENT";
}

function getResourceType(mimetype: string): "image" | "video" | "raw" {
  if (mimetype.startsWith("image/")) return "image";
  if (mimetype.startsWith("video/")) return "video";
  return "raw";
}

export async function uploadToCloudinary(
  fileBuffer: Buffer,
  originalname: string,
  mimetype: string,
  folder: string = "jalseva/complaints"
): Promise<UploadResult> {
  const resourceType = getResourceType(mimetype);

  return new Promise((resolve, reject) => {
    const uploadStream = cloudinary.uploader.upload_stream(
      {
        folder,
        resource_type: resourceType,
      },
      (error, result) => {
        if (error || !result) {
          const errObj = error as unknown as Record<string, unknown> | undefined;
          const responseObj = errObj?.response as Record<string, unknown> | undefined;
          const headers = (errObj?.headers ?? responseObj?.headers) as Record<string, unknown> | undefined;
          const xCldError = headers?.["x-cld-error"] ?? headers?.["X-Cld-Error"];
          const responseBody = errObj?.body ?? responseObj?.body ?? errObj?.error;

          console.error("[Cloudinary] Upload stream error:", {
            message: error?.message,
            http_code: error?.http_code,
            name: error?.name,
            xCldError,
            responseBody,
            folder,
            resourceType,
            mimetype,
            bytes: fileBuffer.length,
            cloudName: cloudinary.config().cloud_name,
            serverTimeUtc: new Date().toISOString(),
          });
          return reject(error || new Error("Upload failed"));
        }
        resolve({
          publicId: result.public_id,
          secureUrl: result.secure_url,
          resourceType: result.resource_type,
          format: result.format || "",
          bytes: result.bytes,
          originalFilename: originalname,
          fileType: getFileType(mimetype),
        });
      }
    );
    uploadStream.end(fileBuffer);
  });
}

export async function deleteFromCloudinary(publicId: string, resourceType: string = "image"): Promise<void> {
  try {
    await cloudinary.uploader.destroy(publicId, {
      resource_type: resourceType as "image" | "video" | "raw",
    });
  } catch (error) {
    console.error(`[Cloudinary] Failed to delete ${publicId}:`, error);
  }
}
