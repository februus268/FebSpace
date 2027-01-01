package com.febspace.order.internal;

import com.lowagie.text.Document;
import com.lowagie.text.Element;
import com.lowagie.text.Font;
import com.lowagie.text.FontFactory;
import com.lowagie.text.Image;
import com.lowagie.text.Paragraph;
import com.lowagie.text.pdf.PdfPCell;
import com.lowagie.text.pdf.PdfPTable;
import com.lowagie.text.pdf.PdfWriter;
import java.awt.Color;
import java.io.ByteArrayOutputStream;
import java.io.InputStream;
import java.text.NumberFormat;
import java.time.OffsetDateTime;
import java.time.ZoneId;
import java.time.format.DateTimeFormatter;
import java.util.Locale;
import org.springframework.stereotype.Component;

@Component
public class ReceiptPdfGenerator {

    private static final DateTimeFormatter DATE_FMT = DateTimeFormatter.ofPattern("dd/MM/yyyy HH:mm:ss")
            .withZone(ZoneId.of("Asia/Ho_Chi_Minh"));

    public byte[] generate(String orderCode, String customerName, String customerEmail,
            String productTitle, long amount, OffsetDateTime completedAt) {
        try (ByteArrayOutputStream out = new ByteArrayOutputStream()) {
            Document document = new Document();
            PdfWriter.getInstance(document, out);
            document.open();

            Font titleFont = FontFactory.getFont(FontFactory.HELVETICA_BOLD, 18, new Color(17, 24, 39));
            Font subFont = FontFactory.getFont(FontFactory.HELVETICA, 11, Color.GRAY);
            Font boldFont = FontFactory.getFont(FontFactory.HELVETICA_BOLD, 11, Color.BLACK);
            Font normalFont = FontFactory.getFont(FontFactory.HELVETICA, 11, Color.DARK_GRAY);

            try (InputStream logo = ReceiptPdfGenerator.class.getResourceAsStream("/brand/febspace-email-logo.png")) {
                if (logo == null) throw new IllegalStateException("FebSpace logo is missing.");
                Image logoImage = Image.getInstance(logo.readAllBytes());
                logoImage.scaleToFit(126, 30);
                logoImage.setAlignment(Element.ALIGN_CENTER);
                logoImage.setSpacingAfter(12);
                document.add(logoImage);
            }

            // Tiêu đề hóa đơn
            Paragraph header = new Paragraph("FEBSPACE - ELECTRONIC RECEIPT", titleFont);
            header.setAlignment(Element.ALIGN_CENTER);
            document.add(header);

            Paragraph sub = new Paragraph("Digital Storefront & Automated Delivery\n\n", subFont);
            sub.setAlignment(Element.ALIGN_CENTER);
            document.add(sub);

            // Bảng chi tiết giao dịch
            PdfPTable table = new PdfPTable(2);
            table.setWidthPercentage(100);
            table.setWidths(new float[] { 35f, 65f });

            String formattedAmount = NumberFormat.getInstance(Locale.of("vi", "VN")).format(amount) + " VND";
            String timeText = completedAt != null ? DATE_FMT.format(completedAt) : "-";

            addRow(table, "Order Code:", orderCode, boldFont, normalFont);
            addRow(table, "Customer:", customerName + " (" + customerEmail + ")", boldFont, normalFont);
            addRow(table, "Document:", productTitle, boldFont, normalFont);
            addRow(table, "Amount Paid:", formattedAmount, boldFont, normalFont);
            addRow(table, "Status:", "COMPLETED", boldFont, normalFont);
            addRow(table, "Completed At:", timeText + " (GMT+7)", boldFont, normalFont);

            document.add(table);

            Paragraph footer = new Paragraph("\nThank you for your purchase at FebSpace!", subFont);
            footer.setAlignment(Element.ALIGN_CENTER);
            document.add(footer);

            document.close();
            return out.toByteArray();
        } catch (Exception ex) {
            throw new IllegalStateException("Failed to generate PDF receipt", ex);
        }
    }

    private void addRow(PdfPTable table, String label, String value, Font labelFont, Font valueFont) {
        PdfPCell c1 = new PdfPCell(new Paragraph(label, labelFont));
        c1.setPadding(8);
        c1.setBackgroundColor(new Color(249, 250, 251));
        table.addCell(c1);

        PdfPCell c2 = new PdfPCell(new Paragraph(value, valueFont));
        c2.setPadding(8);
        table.addCell(c2);
    }
}
