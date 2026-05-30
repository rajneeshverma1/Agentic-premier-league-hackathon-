import { PDFDocument, StandardFonts, rgb } from 'pdf-lib';
import { ScoutingReportData } from './template';

// Helper to filter out emojis and characters that WinAnsi standard fonts cannot encode (0x00 - 0xFF)
function cleanText(str: string): string {
  if (!str) return "";
  return str
    .replace(/[\u{1F300}-\u{1F5FF}\u{1F600}-\u{1F64F}\u{1F680}-\u{1F6FF}\u{2600}-\u{26FF}\u{2700}-\u{27BF}\u{1F900}-\u{1F9FF}\u{1F1E0}-\u{1F1FF}]/gu, '')
    .replace(/[^\x00-\xFF]/g, '') // Strip anything outside standard Western European / WinAnsi range
    .replace(/\s+/g, ' ')
    .trim();
}

export async function generateScoutingReportPdf(data: ScoutingReportData): Promise<Buffer> {
  const pdfDoc = await PDFDocument.create();
  
  // A4 portrait: 595.28 width, 841.89 height
  const page = pdfDoc.addPage([595.28, 841.89]);
  
  // Load Helvetica built-in fonts (no node_modules file reading at runtime)
  const fontBold = await pdfDoc.embedFont(StandardFonts.HelveticaBold);
  const fontRegular = await pdfDoc.embedFont(StandardFonts.Helvetica);
  const fontCourier = await pdfDoc.embedFont(StandardFonts.Courier);
  const fontCourierBold = await pdfDoc.embedFont(StandardFonts.CourierBold);

  const finalGrade = data.agentOutput?.evaluation?.mechanical_grade || data.numbersOnlyOutput?.evaluation?.mechanical_grade || "C";
  const matchPercent = data.engineAnalysis?.match_percentage ?? 80;

  // Colors
  const primaryColor = rgb(74/255, 75/255, 215/255); // #4a4bd7
  const textColor = rgb(31/255, 41/255, 55/255); // #1f2937
  const grayColor = rgb(89/255, 94/255, 120/255); // #595e78
  const lightBgColor = rgb(243/255, 242/255, 255/255); // #f3f2ff
  const borderColor = rgb(226/255, 232/255, 240/255); // #e2e8f0
  
  // Dynamic grade colors
  const getGradeColors = (grade: string) => {
    switch (grade) {
      case "A": return { bg: rgb(209/255, 250/255, 229/255), text: rgb(6/255, 95/255, 70/255) };
      case "B": return { bg: rgb(254/255, 243/255, 199/255), text: rgb(146/255, 64/255, 14/255) };
      case "C":
      default: return { bg: rgb(254/255, 226/255, 226/255), text: rgb(153/255, 27/255, 27/255) };
    }
  };
  const gradeColor = getGradeColors(finalGrade);

  // 1. Header Bar at the top (Y origin is at bottom, so y = 841.89 - 90)
  page.drawRectangle({
    x: 0,
    y: 841.89 - 90,
    width: 595.28,
    height: 90,
    color: primaryColor
  });

  page.drawText('PITCHVISION AI SCOUTING DOSSIER', {
    x: 40,
    y: 841.89 - 42,
    size: 20,
    font: fontBold,
    color: rgb(1, 1, 1)
  });

  page.drawText('BIOMECHANICAL EVALUATION & RADAR DOSSIER', {
    x: 40,
    y: 841.89 - 62,
    size: 8,
    font: fontRegular,
    color: rgb(1, 1, 1)
  });

  // 2. Player Info Card Block
  const cardY = 841.89 - 185;
  page.drawRectangle({
    x: 40,
    y: cardY,
    width: 515.28,
    height: 80,
    color: lightBgColor
  });

  // Draw border line
  page.drawRectangle({
    x: 40,
    y: cardY,
    width: 515.28,
    height: 80,
    borderColor: rgb(236/255, 239/255, 255/255),
    borderWidth: 1
  });

  page.drawText('PLAYER PROFILE ASSESSMENT', {
    x: 55,
    y: cardY + 62,
    size: 8,
    font: fontBold,
    color: primaryColor
  });

  page.drawText(cleanText(data.playerName), {
    x: 55,
    y: cardY + 42,
    size: 15,
    font: fontBold,
    color: textColor
  });

  page.drawText(`${cleanText(data.discipline)} (${cleanText(data.hand || 'Right')}-handed)`, {
    x: 55,
    y: cardY + 22,
    size: 9,
    font: fontRegular,
    color: textColor
  });

  // Card details columns
  page.drawText('Location:', { x: 260, y: cardY + 58, size: 9, font: fontBold, color: grayColor });
  page.drawText(cleanText(data.location || 'Lucknow'), { x: 315, y: cardY + 58, size: 9, font: fontRegular, color: textColor });

  page.drawText('Accuracy:', { x: 260, y: cardY + 40, size: 9, font: fontBold, color: grayColor });
  page.drawText(`${matchPercent}%`, { x: 315, y: cardY + 40, size: 9, font: fontRegular, color: textColor });

  page.drawText('Date:', { x: 260, y: cardY + 22, size: 9, font: fontBold, color: grayColor });
  page.drawText(cleanText(data.analysisTimestamp || new Date().toLocaleDateString()), { x: 315, y: cardY + 22, size: 9, font: fontRegular, color: textColor });

  // Grade badge block
  page.drawRectangle({
    x: 435,
    y: cardY + 15,
    width: 100,
    height: 50,
    color: gradeColor.bg
  });

  page.drawText('OVERALL GRADE', {
    x: 435,
    y: cardY + 48,
    size: 7,
    font: fontBold,
    color: gradeColor.text,
    maxWidth: 100,
    lineHeight: 10
  });

  page.drawText(cleanText(finalGrade), {
    x: 435 + 42,
    y: cardY + 25,
    size: 18,
    font: fontBold,
    color: gradeColor.text
  });

  // 3. Telemetry Table
  const tableTitleY = cardY - 25;
  page.drawText('BIOMECHANICAL TELEMETRY', {
    x: 40,
    y: tableTitleY,
    size: 11,
    font: fontBold,
    color: textColor
  });

  page.drawLine({
    start: { x: 40, y: tableTitleY - 6 },
    end: { x: 555.28, y: tableTitleY - 6 },
    thickness: 1.5,
    color: primaryColor
  });

  const tableHeaderY = tableTitleY - 20;
  page.drawText('PARAMETER', { x: 50, y: tableHeaderY, size: 8, font: fontBold, color: grayColor });
  page.drawText('MEASURED VALUE', { x: 300, y: tableHeaderY, size: 8, font: fontBold, color: grayColor });
  page.drawText('EXPECTED TARGET', { x: 440, y: tableHeaderY, size: 8, font: fontBold, color: grayColor });

  page.drawLine({
    start: { x: 40, y: tableHeaderY - 6 },
    end: { x: 555.28, y: tableHeaderY - 6 },
    thickness: 1,
    color: borderColor
  });

  const metrics = data.discipline === "Fast Bowling" ? [
    { label: "Bowling Arm Elbow Flexion", val: data.calculatedBiometrics?.bowling_arm_elbow_angle, limit: "< 15 (ICC Limit)" },
    { label: "Front Knee Bracing Angle", val: data.calculatedBiometrics?.front_knee_bracing_angle, limit: "160 - 180" },
    { label: "Torso Lateral Flexion", val: data.calculatedBiometrics?.torso_lateral_flexion_angle, limit: "20 - 30" }
  ] : [
    { label: "Leading Elbow Angle", val: data.calculatedBiometrics?.leading_elbow_angle, limit: "65 - 100" },
    { label: "Front Knee Stride Flex", val: data.calculatedBiometrics?.front_knee_flex_angle, limit: "115 - 145" },
    { label: "Head/Shoulder Alignment", val: data.calculatedBiometrics?.head_alignment, limit: "< 0.15 deviation" }
  ];

  let currentY = tableHeaderY - 30;
  metrics.forEach((m, idx) => {
    // Row striping
    page.drawRectangle({
      x: 40,
      y: currentY,
      width: 515.28,
      height: 22,
      color: idx % 2 === 0 ? rgb(250/255, 250/255, 250/255) : rgb(1, 1, 1)
    });

    page.drawText(cleanText(m.label), {
      x: 50,
      y: currentY + 7,
      size: 8.5,
      font: fontBold,
      color: textColor
    });

    page.drawText(m.val !== undefined ? `${m.val}` : 'N/A', {
      x: 300,
      y: currentY + 7,
      size: 9,
      font: fontCourierBold,
      color: primaryColor
    });

    page.drawText(cleanText(m.limit), {
      x: 440,
      y: currentY + 7,
      size: 9,
      font: fontCourier,
      color: grayColor
    });

    currentY -= 22;
  });

  // 4. Stance Image & AI Insights
  const insightsTitleY = currentY - 20;
  page.drawText('INTELLIGENT INSIGHTS & RADAR CAPTURE', {
    x: 40,
    y: insightsTitleY,
    size: 11,
    font: fontBold,
    color: textColor
  });

  page.drawLine({
    start: { x: 40, y: insightsTitleY - 6 },
    end: { x: 555.28, y: insightsTitleY - 6 },
    thickness: 1.5,
    color: primaryColor
  });

  const blockY = insightsTitleY - 176;
  let commentsWidth = 515.28;
  let commentsX = 40;

  // Render pose image inside the PDF on the left if present
  if (data.capturedFrameUrl && data.capturedFrameUrl.startsWith('data:image')) {
    try {
      const base64Data = data.capturedFrameUrl.split(';base64,').pop();
      if (base64Data) {
        const imgBuffer = Buffer.from(base64Data, 'base64');
        let embeddedImage;
        if (data.capturedFrameUrl.includes('image/png')) {
          embeddedImage = await pdfDoc.embedPng(imgBuffer);
        } else {
          embeddedImage = await pdfDoc.embedJpg(imgBuffer);
        }

        // Draw image visual frame card
        page.drawRectangle({
          x: 40,
          y: blockY,
          width: 160,
          height: 160,
          borderColor: borderColor,
          borderWidth: 1,
          color: rgb(251/255, 251/255, 251/255)
        });

        // Draw image scaled
        page.drawImage(embeddedImage, {
          x: 45,
          y: blockY + 5,
          width: 150,
          height: 150
        });

        commentsX = 220;
        commentsWidth = 335.28;
      }
    } catch (imgErr) {
      console.error("Failed to embed base64 image in pdf-lib:", imgErr);
    }
  }

  // Draw Comments Box card
  page.drawRectangle({
    x: commentsX,
    y: blockY,
    width: commentsWidth,
    height: 160,
    borderColor: rgb(221/255, 214/255, 254/255),
    borderWidth: 1,
    color: rgb(250/255, 245/255, 255/255)
  });

  page.drawText('VISION ENHANCED ASSESSMENT SUMMARY', {
    x: commentsX + 15,
    y: blockY + 140,
    size: 7.5,
    font: fontBold,
    color: primaryColor
  });

  const technicalSummary = data.agentOutput?.evaluation?.technical_summary || data.numbersOnlyOutput?.evaluation?.technical_summary || "Visual stance coordinates captured successfully.";
  
  page.drawText(cleanText(technicalSummary), {
    x: commentsX + 15,
    y: blockY + 125,
    size: 8,
    font: fontRegular,
    color: textColor,
    maxWidth: commentsWidth - 30,
    lineHeight: 11
  });

  // Draw coaching tip
  const awadhiTip = data.agentOutput?.vernacular_feedback?.coaching_tips_awadhi;
  const hindiTip = data.numbersOnlyOutput?.vernacular_feedback?.coaching_tips_hindi;
  
  if (awadhiTip) {
    page.drawText(cleanText(`Awadhi Tip: "${awadhiTip}"`), {
      x: commentsX + 15,
      y: blockY + 40,
      size: 8,
      font: fontRegular,
      color: rgb(124/255, 58/255, 237/255), // Purple
      maxWidth: commentsWidth - 30,
      lineHeight: 10
    });
  } else if (hindiTip) {
    page.drawText(cleanText(`Hindi Tip: "${hindiTip}"`), {
      x: commentsX + 15,
      y: blockY + 40,
      size: 8,
      font: fontRegular,
      color: rgb(124/255, 58/255, 237/255), // Purple
      maxWidth: commentsWidth - 30,
      lineHeight: 10
    });
  }

  // 5. Brand footer branding
  page.drawText('Generated by PitchVision AI — Professional Multimodal Scouting for Grassroots Cricket.', {
    x: 40,
    y: 30,
    size: 7.5,
    font: fontRegular,
    color: grayColor,
    maxWidth: 515.28,
    lineHeight: 10
  });

  // Save the document and compile as Buffer
  const pdfBytes = await pdfDoc.save();
  return Buffer.from(pdfBytes);
}
