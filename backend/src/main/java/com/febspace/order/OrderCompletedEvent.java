package com.febspace.order;

import java.util.UUID;

public record OrderCompletedEvent(UUID orderId) {}
