-- Disposable databases only. The fixture password has no production privileges.
DO $$ BEGIN
    IF current_database() <> 'febspace_stage' OR EXISTS (SELECT 1 FROM users) THEN
        RAISE EXCEPTION 'A fresh staging database is required';
    END IF;
END $$;
INSERT INTO users(email,full_name,role,password_hash)
SELECT email,role,role,'$2b$12$TBgm98iVivZscDjTVEIilO1x3ntPQxUZBowrvBGFje3oqbatNYMDu'
FROM (VALUES('buyer@example.test','CUSTOMER'),('ops@example.test','ADMIN')) AS seed(email,role);
INSERT INTO products(title,slug,description,category,price,storage_key,status)
VALUES ('QA Document','qa-document','Local QA sample','TECH',5000,'private/qa.pdf','PUBLISHED');
INSERT INTO orders(order_code,user_id,product_id,amount,status,completed_at,expires_at)
SELECT 'FS-ABCD1234',u.id,p.id,5000,'COMPLETED',now(),now()+interval '15 minutes' FROM users u CROSS JOIN products p
WHERE u.role='CUSTOMER' AND p.slug='qa-document';
INSERT INTO payments(order_id,payos_order_code,amount,status,paid_at,transaction_ref,raw_webhook_payload)
SELECT id,1234567,amount,'SUCCEEDED',now(),'fixture','{}' FROM orders;
INSERT INTO ledger_transactions(order_id,payment_id,entry_type,description)
SELECT order_id,id,'SALE_REVENUE','QA sale' FROM payments;
UPDATE delivery_jobs SET state='FAILED', attempts=4;
INSERT INTO payment_alerts(provider_code,reason) VALUES (1234567,'Staging fixture');
