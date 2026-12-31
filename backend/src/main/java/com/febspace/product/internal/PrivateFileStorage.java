package com.febspace.product.internal;

import java.io.IOException;
import java.io.InputStream;
import java.nio.channels.Channels;
import java.util.UUID;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.http.HttpStatus;
import org.springframework.stereotype.Component;
import org.springframework.web.multipart.MultipartFile;
import org.springframework.web.server.ResponseStatusException;
import software.amazon.awssdk.core.sync.RequestBody;
import software.amazon.awssdk.services.s3.S3Client;
import software.amazon.awssdk.services.s3.model.NoSuchKeyException;
import software.amazon.awssdk.services.s3.model.S3Exception;

@Component
public class PrivateFileStorage {
    private static final String PREFIX = "documents/";
    private final S3Client client;
    private final String bucket;
    private final LocalFileStorage legacy;

    public PrivateFileStorage(
            @Value("${febspace.r2.endpoint:}") String endpoint,
            @Value("${febspace.r2.access-key-id:}") String accessKeyId,
            @Value("${febspace.r2.secret-access-key:}") String secretAccessKey,
            @Value("${febspace.r2.private-bucket:febspace-private00}") String privateBucket,
            @Value("${febspace.r2.public-bucket:febspace-public}") String publicBucket,
            LocalFileStorage legacy) {
        if (privateBucket.isBlank() || privateBucket.equals(publicBucket)) {
            throw new IllegalArgumentException("Choose a separate private R2 bucket for original documents.");
        }
        this.bucket = privateBucket;
        this.legacy = legacy;
        this.client = R2Clients.create(endpoint, accessKeyId, secretAccessKey);
    }

    public String store(MultipartFile file) throws IOException {
        if (file == null || file.isEmpty()) {
            throw new IllegalArgumentException("Uploaded document must not be empty.");
        }
        String name = file.getOriginalFilename();
        if (name == null || !name.matches("(?i).+\\.(pdf|zip|fig)")) {
            throw new IllegalArgumentException("Choose a PDF, ZIP or FIG file.");
        }
        String safeName = name.replaceAll("[^a-zA-Z0-9._-]", "_");
        if (safeName.length() > 180)
            safeName = safeName.substring(safeName.length() - 180);
        String key = PREFIX + UUID.randomUUID() + "/" + safeName;
        try (var stream = file.getInputStream()) {
            client().putObject(b -> b.bucket(bucket).key(key).contentType(file.getContentType()),
                    RequestBody.fromInputStream(stream, file.getSize()));
        } catch (S3Exception ex) {
            if (ex.statusCode() == 403 || ex.statusCode() == 404) {
                throw new ResponseStatusException(HttpStatus.SERVICE_UNAVAILABLE,
                        "Check the private R2 bucket name and the backend token's Object Read & Write permissions.");
            }
            throw ex;
        }
        return key;
    }

    public void deleteUpload(String key) {
        if (!key.startsWith(PREFIX))
            throw new IllegalArgumentException("Invalid upload key.");
        client().deleteObject(b -> b.bucket(bucket).key(key));
    }

    public record Download(String name, long length, InputStream stream) implements AutoCloseable {
        @Override
        public void close() throws IOException {
            stream.close();
        }
    }

    public static String fileName(String key) {
        return key.substring(key.lastIndexOf('/') + 1);
    }

    public Download open(String key) throws IOException {
        if (key == null || key.isBlank() || key.endsWith("/") || key.contains("\\")
                || key.contains("/../") || key.contains("/./")
                || key.chars().anyMatch(Character::isISOControl)) {
            throw new ResponseStatusException(HttpStatus.NOT_FOUND, "File not found.");
        }
        // Existing purchases still reference files created before R2 uploads.
        if (!key.startsWith(PREFIX)) {
            var file = legacy.open(key);
            try {
                return new Download(file.name(), file.channel().size(), Channels.newInputStream(file.channel()));
            } catch (IOException ex) {
                file.close();
                throw ex;
            }
        }
        try {
            var stream = client().getObject(b -> b.bucket(bucket).key(key));
            return new Download(fileName(key), stream.response().contentLength(), stream);
        } catch (NoSuchKeyException ex) {
            throw new ResponseStatusException(HttpStatus.NOT_FOUND, "File not found.");
        }
    }

    public byte[] loadAsBytes(String storageKey) throws IOException {
        try (var download = open(storageKey)) {
            return download.stream().readAllBytes();
        }
    }

    private S3Client client() {
        if (client == null) {
            throw new IllegalStateException("Cloudflare R2 is not configured.");
        }
        return client;
    }
}
