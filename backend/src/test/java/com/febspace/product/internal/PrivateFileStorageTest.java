package com.febspace.product.internal;

import static org.junit.jupiter.api.Assertions.*;

import com.sun.net.httpserver.HttpServer;
import java.net.InetSocketAddress;
import java.util.concurrent.atomic.AtomicReference;
import org.junit.jupiter.api.Test;
import org.springframework.mock.web.MockMultipartFile;

class PrivateFileStorageTest {
    @Test
    void originalIsUploadedAndReadOnlyFromPrivateBucket() throws Exception {
        var server = HttpServer.create(new InetSocketAddress("127.0.0.1", 0), 0);
        var path = new AtomicReference<String>();
        var bytes = new AtomicReference<byte[]>();
        server.createContext("/", exchange -> {
            try (exchange) {
                String target = exchange.getRequestURI().getPath();
                if ("PUT".equals(exchange.getRequestMethod())) {
                    path.set(target);
                    bytes.set(exchange.getRequestBody().readAllBytes());
                    exchange.sendResponseHeaders(200, -1);
                } else if (target.equals(path.get())) {
                    exchange.sendResponseHeaders(200, bytes.get().length);
                    exchange.getResponseBody().write(bytes.get());
                } else {
                    exchange.sendResponseHeaders(404, -1);
                }
            }
        });
        server.start();
        try {
            var storage = new PrivateFileStorage("http://127.0.0.1:" + server.getAddress().getPort(),
                    "test-id", "test-secret", "originals", "covers", new LocalFileStorage("./unused"));
            var file = new MockMultipartFile("file", "My guide.pdf", "application/pdf", new byte[]{1, 2, 3});
            String key = storage.store(file);
            assertEquals("/originals/" + key, path.get());
            assertEquals("My_guide.pdf", PrivateFileStorage.fileName(key));
            assertArrayEquals(file.getBytes(), storage.loadAsBytes(key));
        } finally {
            server.stop(0);
        }
    }

    @Test
    void refusesPublicBucketForOriginals() {
        assertThrows(IllegalArgumentException.class, () ->
                new PrivateFileStorage("", "", "", "same", "same", new LocalFileStorage("./unused")));
    }
}
