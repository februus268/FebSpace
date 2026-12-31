package com.febspace.product.internal;

import static java.nio.file.LinkOption.NOFOLLOW_LINKS;
import static java.nio.file.StandardOpenOption.READ;

import java.io.IOException;
import java.nio.channels.SeekableByteChannel;
import java.nio.file.Files;
import java.nio.file.InvalidPathException;
import java.nio.file.Path;
import java.nio.file.SecureDirectoryStream;
import java.nio.file.attribute.BasicFileAttributeView;
import java.util.Set;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.http.HttpStatus;
import org.springframework.stereotype.Component;
import org.springframework.web.server.ResponseStatusException;

@Component
public class LocalFileStorage {

    private final Path root;

    public LocalFileStorage(@Value("${febspace.storage.private-dir}") String directory) {
        if (directory.isBlank()) {
            throw new IllegalArgumentException("A private storage directory is required.");
        }
        root = Path.of(directory).toAbsolutePath().normalize();
    }

    public record Download(String name, SeekableByteChannel channel) implements AutoCloseable {
        @Override
        public void close() throws IOException {
            channel.close();
        }
    }

    public Download open(String storageKey) {
        try {
            String key = storageKey.startsWith("private/") ? storageKey.substring("private/".length()) : storageKey;
            if (key.isBlank() || key.endsWith("/") || key.contains("\\") || key.contains(":")
                    || key.chars().anyMatch(Character::isISOControl)) {
                throw missing();
            }
            Path relative = Path.of(key);
            if (relative.isAbsolute() || !relative.normalize().equals(relative)) {
                throw missing();
            }
            for (Path part : relative) {
                if (part.toString().equals("..")) {
                    throw missing();
                }
            }

            Path base = root.toRealPath();
            try (var directory = Files.newDirectoryStream(base)) {
                // Resolve each component relative to an open directory handle where supported.
                if (directory instanceof SecureDirectoryStream<Path> secure) {
                    return openRelative(secure, relative);
                }
                Path file = base.resolve(relative).toRealPath();
                if (!file.startsWith(base) || !file.equals(base.resolve(relative))
                        || !Files.isRegularFile(file, NOFOLLOW_LINKS)) {
                    throw missing();
                }
                return new Download(file.getFileName().toString(), Files.newByteChannel(file, READ, NOFOLLOW_LINKS));
            }
        } catch (InvalidPathException | IOException ex) {
            throw missing();
        }
    }

    private Download openRelative(SecureDirectoryStream<Path> directory, Path path) throws IOException {
        Path name = path.getName(0);
        if (path.getNameCount() > 1) {
            try (var child = directory.newDirectoryStream(name, NOFOLLOW_LINKS)) {
                return openRelative(child, path.subpath(1, path.getNameCount()));
            }
        }
        var attributes = directory.getFileAttributeView(name, BasicFileAttributeView.class, NOFOLLOW_LINKS);
        if (!attributes.readAttributes().isRegularFile()) {
            throw missing();
        }
        return new Download(name.toString(), directory.newByteChannel(name, Set.of(READ, NOFOLLOW_LINKS)));
    }

    private static ResponseStatusException missing() {
        return new ResponseStatusException(HttpStatus.NOT_FOUND, "File not found.");
    }
}
