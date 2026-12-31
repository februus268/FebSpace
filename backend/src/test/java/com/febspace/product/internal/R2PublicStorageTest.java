package com.febspace.product.internal;

import static org.junit.jupiter.api.Assertions.*;

import com.sun.net.httpserver.HttpServer;
import java.net.InetSocketAddress;
import java.util.concurrent.atomic.AtomicReference;
import org.junit.jupiter.api.Test;
import org.springframework.context.annotation.AnnotationConfigApplicationContext;
import org.springframework.mock.web.MockMultipartFile;
import org.springframework.test.context.support.TestPropertySourceUtils;

class R2PublicStorageTest {
    @Test
    void mapsEnvironmentAndUploadsToConfiguredBucket() throws Exception {
        var server = HttpServer.create(new InetSocketAddress("127.0.0.1", 0), 0);
        var path = new AtomicReference<String>();
        var body = new AtomicReference<byte[]>();
        server.createContext("/", exchange -> {
            try (exchange) {
                path.set(exchange.getRequestURI().getPath());
                body.set(exchange.getRequestBody().readAllBytes());
                exchange.sendResponseHeaders("PUT".equals(exchange.getRequestMethod()) ? 200 : 405, -1);
            }
        });
        server.start();
        try (var context = new AnnotationConfigApplicationContext()) {
            TestPropertySourceUtils.addPropertiesFilesToEnvironment(context, "classpath:application.properties");
            TestPropertySourceUtils.addInlinedPropertiesToEnvironment(context,
                    "R2_ENDPOINT=http://127.0.0.1:" + server.getAddress().getPort(),
                    "R2_ACCESS_KEY_ID=test-id", "R2_SECRET_ACCESS_KEY=test-secret",
                    "R2_PUBLIC_BUCKET=test-bucket", "R2_PUBLIC_BASE_URL=https://cdn.example.test/");
            context.register(R2PublicStorage.class);
            context.refresh();
            var file = new MockMultipartFile("file", "cover.png", "image/png", new byte[]{1, 2, 3});
            String url = context.getBean(R2PublicStorage.class).uploadPublicAsset(file, "covers");
            assertTrue(url.startsWith("https://cdn.example.test/covers/"));
            assertTrue(url.endsWith(".png"));
            assertEquals("/test-bucket" + java.net.URI.create(url).getPath(), path.get());
            assertArrayEquals(file.getBytes(), body.get());
        } finally {
            server.stop(0);
        }
    }
}
