package com.febspace.order.internal;

import static org.assertj.core.api.Assertions.assertThat;

import com.lowagie.text.pdf.PdfReader;
import com.lowagie.text.pdf.PdfName;
import com.lowagie.text.pdf.parser.PdfTextExtractor;
import java.nio.charset.StandardCharsets;
import java.time.OffsetDateTime;
import java.time.ZoneOffset;
import java.util.UUID;
import net.datafaker.Faker;
import org.junit.jupiter.api.Test;

class ReceiptPdfGeneratorTest {

    private final ReceiptPdfGenerator generator = new ReceiptPdfGenerator();
    private final Faker faker = new Faker();

    @Test
    void generate_producesValidPdfWithOrderDetails() throws Exception {
        String orderCode = "FS-" + UUID.randomUUID().toString().substring(0, 8).toUpperCase();
        String customerName = faker.name().fullName();
        String customerEmail = faker.internet().safeEmailAddress();
        String productTitle = faker.book().title();
        long amount = faker.number().numberBetween(10000L, 500000L);
        OffsetDateTime completedAt = OffsetDateTime.now(ZoneOffset.ofHours(7));

        byte[] pdfBytes = generator.generate(
                orderCode, customerName, customerEmail, productTitle, amount, completedAt);

        assertThat(pdfBytes).isNotEmpty();
        assertThat(new String(pdfBytes, 0, 4, StandardCharsets.US_ASCII)).isEqualTo("%PDF");

        try (PdfReader reader = new PdfReader(pdfBytes)) {
            assertThat(reader.getNumberOfPages()).isOne();
            var resources = reader.getPageN(1).getAsDict(PdfName.RESOURCES);
            assertThat(resources.getAsDict(PdfName.XOBJECT).size()).isPositive();
            String text = new PdfTextExtractor(reader).getTextFromPage(1);
            assertThat(text).contains(orderCode, customerName, customerEmail, productTitle);
        }
    }
}
