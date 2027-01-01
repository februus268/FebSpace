package com.febspace.product.internal;

import com.fasterxml.jackson.core.JsonProcessingException;
import com.fasterxml.jackson.core.type.TypeReference;
import com.fasterxml.jackson.databind.ObjectMapper;
import java.util.List;

public final class PreviewImages {
    private static final ObjectMapper JSON = new ObjectMapper();
    private static final TypeReference<List<String>> STRING_LIST = new TypeReference<>() {};
    public static final int MAX_COUNT = 5;

    private PreviewImages() {}

    public static List<String> parse(String value) {
        if (value == null || value.isBlank()) return List.of();
        List<String> urls;
        if (value.stripLeading().startsWith("[")) {
            try {
                urls = JSON.readValue(value, STRING_LIST);
            } catch (JsonProcessingException ex) {
                throw new IllegalArgumentException("Invalid preview images.", ex);
            }
        } else {
            urls = List.of(value);
        }
        if (urls.size() > MAX_COUNT || urls.stream().anyMatch(url -> url == null || url.isBlank())) {
            throw new IllegalArgumentException("A preview can contain up to five images.");
        }
        if (urls.stream().anyMatch(url -> url.matches("(?i).*\\.pdf(?:[?#].*)?$")) && urls.size() > 1) {
            throw new IllegalArgumentException("A PDF preview cannot be combined with preview images.");
        }
        return List.copyOf(urls);
    }
}
