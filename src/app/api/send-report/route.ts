import { NextResponse } from 'next/server';
import { Resend } from 'resend';
import nodemailer from 'nodemailer';
import { z } from 'zod';
import { generateScoutingReportHtml } from './template';
import { generateScoutingReportPdf } from './pdfGenerator';

// Validate input request schema
const ReportRequestSchema = z.object({
  email: z.string().email({ message: "Invalid email format" }),
  playerName: z.string().min(1, { message: "Player name is required" }),
  location: z.string().optional().default("Lucknow"),
  discipline: z.string().optional().default("Fast Bowling"),
  hand: z.string().optional().default("Right"),
  calculatedBiometrics: z.record(z.any()).optional(),
  engineAnalysis: z.record(z.any()).optional(),
  agentOutput: z.record(z.any()).optional(),
  numbersOnlyOutput: z.record(z.any()).optional(),
  capturedFrameUrl: z.string().optional(), // Base64 or Image URL
  analysisTimestamp: z.string().optional()
});

/**
 * Handles incoming Scouting Report dispatch payloads.
 * Multi-stage pipeline: Resend API -> custom SMTP -> Ethereal Sandbox fallbacks.
 */
export async function POST(req: Request) {
  try {
    const rawBody = await req.json();

    // 1. Validate incoming JSON data
    const validation = ReportRequestSchema.safeParse(rawBody);
    if (!validation.success) {
      return NextResponse.json({
        success: false,
        error: "Validation Failure",
        details: validation.error.format()
      }, { status: 400 });
    }

    const report = validation.data;
    const finalGrade = report.agentOutput?.evaluation?.mechanical_grade || report.numbersOnlyOutput?.evaluation?.mechanical_grade || "C";

    // 2. Compile HTML body and PDF attachment
    const htmlBody = generateScoutingReportHtml(report);
    console.log(`[PDF] Compiling dynamic Brand Orange PDF report for ${report.playerName}...`);
    const pdfBuffer = await generateScoutingReportPdf(report);
    const pdfFilename = `scouting_report_${report.playerName.toLowerCase().replace(/\s+/g, '_')}.pdf`;

    // 3. Multimodal dispatch pipeline
    let dispatchSuccess = false;
    let dispatchMethod = "";
    let previewUrl = "";
    let errorLog = "";

    // --- STAGE 1: Try Resend Delivery ---
    const resendApiKey = process.env.RESEND_API_KEY;
    if (resendApiKey && !resendApiKey.includes("your_key")) {
      try {
        console.log(`[EMAIL] Attempting delivery via Resend API to ${report.email}...`);
        const resend = new Resend(resendApiKey);
        const resendResponse = await resend.emails.send({
          from: 'PitchVision AI <onboarding@resend.dev>',
          to: report.email,
          subject: `🏏 Scouting Report Dossier: ${report.playerName} (Grade ${finalGrade})`,
          html: htmlBody,
          attachments: [
            {
              filename: pdfFilename,
              content: pdfBuffer,
            }
          ]
        });

        if (!resendResponse.error) {
          dispatchSuccess = true;
          dispatchMethod = "Resend API";
          console.log(`[EMAIL] Resend delivery succeeded. Message ID: ${resendResponse.data?.id}`);
        } else {
          errorLog += `Resend failed: ${resendResponse.error.message}. `;
          if (resendResponse.error.message.includes("testing emails")) {
            errorLog += `[SANDBOX_RESTRICTION] `;
          }
        }
      } catch (err: any) {
        errorLog += `Resend exception: ${err.message}. `;
      }
    }

    // --- STAGE 2: Try Configured Nodemailer SMTP ---
    if (!dispatchSuccess) {
      const smtpHost = process.env.SMTP_HOST;
      const smtpUser = process.env.SMTP_USER;
      const smtpPass = process.env.SMTP_PASS;

      // Ensure user changed the placeholders before attempting actual SMTP
      if (smtpHost && smtpUser && smtpPass && !smtpUser.includes("username")) {
        try {
          console.log(`[EMAIL] Attempting delivery via custom SMTP (${smtpHost}) to ${report.email}...`);
          const transporter = nodemailer.createTransport({
            host: smtpHost,
            port: Number(process.env.SMTP_PORT) || 587,
            secure: process.env.SMTP_SECURE === 'true',
            auth: {
              user: smtpUser,
              pass: smtpPass
            }
          });

          await transporter.sendMail({
            from: `"${process.env.SMTP_FROM_NAME || 'PitchVision AI'}" <${process.env.SMTP_FROM_EMAIL || 'reports@pitchvision.ai'}>`,
            to: report.email,
            subject: `🏏 Scouting Report Dossier: ${report.playerName} (Grade ${finalGrade})`,
            html: htmlBody,
            attachments: [
              {
                filename: pdfFilename,
                content: pdfBuffer,
                contentType: 'application/pdf'
              }
            ]
          });

          dispatchSuccess = true;
          dispatchMethod = "SMTP Transporter";
          console.log(`[EMAIL] SMTP delivery succeeded.`);
        } catch (err: any) {
          errorLog += `SMTP failed: ${err.message}. `;
        }
      }
    }

    // --- STAGE 3: Ethereal SMTP Sandbox Delivery (Dynamic dynamic fallback) ---
    if (!dispatchSuccess) {
      try {
        console.log(`[EMAIL] Stage 1/2 offline. Activating dynamic Ethereal Sandbox SMTP for ${report.email}...`);
        const testAccount = await nodemailer.createTestAccount();
        const testTransporter = nodemailer.createTransport({
          host: "smtp.ethereal.email",
          port: 587,
          secure: false,
          auth: {
            user: testAccount.user,
            pass: testAccount.pass
          }
        });

        const info = await testTransporter.sendMail({
          from: '"PitchVision AI Sandbox" <reports@pitchvision.ai>',
          to: report.email,
          subject: `🏏 [SANDBOX] Scouting Report Dossier: ${report.playerName} (Grade ${finalGrade})`,
          html: htmlBody,
          attachments: [
            {
              filename: pdfFilename,
              content: pdfBuffer,
              contentType: 'application/pdf'
            }
          ]
        });

        previewUrl = nodemailer.getTestMessageUrl(info) || "";
        dispatchSuccess = true;
        dispatchMethod = "Ethereal Sandbox SMTP";
        console.log(`[EMAIL] Ethereal delivery succeeded. Preview link: ${previewUrl}`);
      } catch (err: any) {
        errorLog += `Ethereal fallback exception: ${err.message}. `;
      }
    }

    if (dispatchSuccess) {
      const isSandboxRestriction = errorLog.includes("[SANDBOX_RESTRICTION]");
      return NextResponse.json({
        success: !isSandboxRestriction,
        sandbox_restriction: isSandboxRestriction,
        allowed_email: "mohdtabishkhan001@gmail.com",
        message: isSandboxRestriction 
          ? "Resend is in Sandbox Mode. Real emails can only be sent to the registered developer address: mohdtabishkhan001@gmail.com."
          : `Report PDF successfully sent using ${dispatchMethod}!`,
        previewUrl: previewUrl || undefined,
        recipient: report.email
      });
    } else {
      throw new Error(`All email dispatch pipelines failed: ${errorLog}`);
    }

  } catch (error: any) {
    console.error("📧 [EMAIL DELIVERY API FAILURE]:", error);
    return NextResponse.json({
      success: false,
      error: "Internal Server Delivery Failure",
      message: error.message || "Failed to compile PDF and dispatch email."
    }, { status: 500 });
  }
}
