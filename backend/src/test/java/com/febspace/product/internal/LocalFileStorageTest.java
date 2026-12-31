package com.febspace.product.internal;

import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.assertThatThrownBy;

import java.nio.channels.Channels;
import java.nio.charset.StandardCharsets;
import java.nio.file.Files;
import java.nio.file.Path;
import net.datafaker.Faker;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.api.io.TempDir;
import org.springframework.web.server.ResponseStatusException;

class LocalFileStorageTest {

    private final Faker faker = new Faker();

    @TempDir
    Path tempRootDir;

    private LocalFileStorage storage;

    @BeforeEach
    void setUp() {
        storage = new LocalFileStorage(tempRootDir.toString());
    }

    @Test
    void open_validFile_returnsItsContent() throws Exception {
        byte[] content = faker.lorem().paragraphs(2).toString().getBytes(StandardCharsets.UTF_8);
        Files.write(tempRootDir.resolve("system-design-guide.pdf"), content);

        try (var download = storage.open("private/system-design-guide.pdf")) {
            assertThat(download.name()).isEqualTo("system-design-guide.pdf");
            assertThat(Channels.newInputStream(download.channel()).readAllBytes()).isEqualTo(content);
        }
    }

    @Test
    void open_missingFile_returnsNotFound() {
        assertThatThrownBy(() -> storage.open("private/missing.pdf"))
                .isInstanceOf(ResponseStatusException.class);
    }

    @Test
    void open_pathTraversalKey_rejectsWithNotFound() {
        assertThatThrownBy(() -> storage.open("../outside-secret.pdf"))
                .isInstanceOf(ResponseStatusException.class);

        assertThatThrownBy(() -> storage.open("../../etc/passwd"))
                .isInstanceOf(ResponseStatusException.class);
    }
}
