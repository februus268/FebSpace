package com.febspace.product.internal;

import static org.junit.jupiter.api.Assertions.assertEquals;
import static org.junit.jupiter.api.Assertions.assertThrows;

import java.util.List;
import org.junit.jupiter.api.Test;

class PreviewImagesTest {
    @Test
    void readsLegacySinglePreviewAndMultipleImageUrls() {
        assertEquals(List.of("/previews/one.pdf"), PreviewImages.parse("/previews/one.pdf"));
        assertEquals(List.of("/previews/one.webp", "/previews/two.webp"),
                PreviewImages.parse("[\"/previews/one.webp\",\"/previews/two.webp\"]"));
    }

    @Test
    void rejectsTooManyImagesAndMixedPdfPreviews() {
        assertThrows(IllegalArgumentException.class, () -> PreviewImages.parse(
                "[\"1.webp\",\"2.webp\",\"3.webp\",\"4.webp\",\"5.webp\",\"6.webp\"]"));
        assertThrows(IllegalArgumentException.class, () -> PreviewImages.parse(
                "[\"one.pdf\",\"two.webp\"]"));
    }
}
