package com.febspace.product.internal;

import java.io.IOException;
import java.util.Set;
import java.util.UUID;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.stereotype.Component;
import org.springframework.web.multipart.MultipartFile;
import software.amazon.awssdk.core.sync.RequestBody;
import software.amazon.awssdk.services.s3.S3Client;
import software.amazon.awssdk.services.s3.model.PutObjectRequest;

@Component
public class R2PublicStorage {

    private static final Set<String> ALLOWED_CONTENT_TYPES = Set.of(
            "image/jpeg", "image/png", "image/webp", "application/pdf");

    private final S3Client s3Client;
    private final String bucketName;
    private final String publicBaseUrl;

    public R2PublicStorage(
            @Value("${febspace.r2.endpoint:}") String endpoint,
            @Value("${febspace.r2.access-key-id:}") String accessKeyId,
            @Value("${febspace.r2.secret-access-key:}") String secretAccessKey,
            @Value("${febspace.r2.public-bucket:febspace-public}") String bucketName,
            @Value("${febspace.r2.public-base-url:}") String publicBaseUrl) {
        this.bucketName = bucketName;
        this.publicBaseUrl = publicBaseUrl.replaceAll("/+$", "");
        this.s3Client = bucketName.isBlank() || publicBaseUrl.isBlank() ? null
                : R2Clients.create(endpoint, accessKeyId, secretAccessKey);
    }

    public String uploadPublicAsset(MultipartFile file, String folder) throws IOException {
        if (s3Client == null) {
            throw new IllegalStateException("Cloudflare R2 storage is not configured.");
        }
        if (file == null || file.isEmpty()) {
            throw new IllegalArgumentException("Uploaded file must not be empty.");
        }
        String contentType = file.getContentType();
        if (contentType == null || !ALLOWED_CONTENT_TYPES.contains(contentType)) {
            throw new IllegalArgumentException("Only PNG, JPG, WEBP images or PDF previews are allowed.");
        }

        String ext = switch (contentType) {
            case "image/png" -> ".png";
            case "image/webp" -> ".webp";
            case "application/pdf" -> ".pdf";
            default -> ".jpg";
        };
        String objectKey = folder + "/" + UUID.randomUUID() + ext;

        PutObjectRequest request = PutObjectRequest.builder()
                .bucket(bucketName)
                .key(objectKey)
                .contentType(contentType)
                .build();

        try (var stream = file.getInputStream()) {
            s3Client.putObject(request, RequestBody.fromInputStream(stream, file.getSize()));
        }
        return publicBaseUrl + "/" + objectKey;
    }
}
