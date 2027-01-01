ALTER TABLE product_reviews
    ADD COLUMN public_id UUID NOT NULL DEFAULT gen_random_uuid() UNIQUE,
    ADD COLUMN shop_reply VARCHAR(1500);
CREATE TABLE review_feedback (
    review_id UUID NOT NULL REFERENCES product_reviews(public_id) ON DELETE CASCADE,
    user_id UUID NOT NULL REFERENCES users(id) ON DELETE CASCADE,
    kind TEXT NOT NULL CHECK(kind IN ('HELPFUL','REPORT')),
    PRIMARY KEY (review_id,user_id,kind)
);
