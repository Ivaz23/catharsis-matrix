import { jsPDF } from "jspdf";
import { SavedCalculation } from '../types';
import { getSpeech, generateFullAudioAnalysisText } from './geminiService';

export const downloadFullAudioAnalysis = async (
  type: 'individual' | 'compatibility',
  data: any,
  filename: string
) => {
  try {
    const fullText = await generateFullAudioAnalysisText(type, data);
    await downloadAudioForCalculation(fullText, filename);
  } catch (e) {
    console.error("Full audio download error:", e);
  }
};

export const exportCalculationsToPdf = (calculations: SavedCalculation[]) => {
  const doc = new jsPDF();
  let y = 10;

  calculations.forEach((calc, index) => {
    if (index > 0) {
      doc.addPage();
      y = 10;
    }
    
    doc.setFontSize(18);
    doc.setTextColor(180, 130, 0); // Amber-ish
    doc.text(`Матрица Судьбы: ${calc.input.name}`, 10, y);
    y += 10;
    
    doc.setFontSize(10);
    doc.setTextColor(100, 100, 100);
    doc.text(`Дата расчета: ${new Date(calc.timestamp).toLocaleString('ru-RU')}`, 10, y);
    y += 10;
    
    doc.setFontSize(12);
    doc.setTextColor(0, 0, 0);
    doc.text(`Дата рождения: ${calc.input.birthDate}`, 10, y);
    y += 10;
    
    if (calc.analysis) {
      doc.setFontSize(14);
      doc.text("Введение:", 10, y);
      y += 7;
      doc.setFontSize(10);
      const introLines = doc.splitTextToSize(calc.analysis.introduction, 180);
      doc.text(introLines, 10, y);
      y += introLines.length * 5 + 5;

      calc.analysis.sections.forEach(section => {
        if (y > 260) {
          doc.addPage();
          y = 10;
        }
        doc.setFontSize(12);
        doc.text(section.title, 10, y);
        y += 7;
        doc.setFontSize(10);
        const contentLines = doc.splitTextToSize(section.content, 180);
        doc.text(contentLines, 10, y);
        y += contentLines.length * 5 + 7;
      });
    }

    if (calc.astrologyResult) {
      if (y > 250) {
        doc.addPage();
        y = 10;
      }
      doc.setFontSize(14);
      doc.text("Астрологический прогноз:", 10, y);
      y += 10;
      doc.setFontSize(10);
      const astroLines = doc.splitTextToSize(calc.astrologyResult.introduction, 180);
      doc.text(astroLines, 10, y);
      y += astroLines.length * 5 + 5;
    }
  });

  doc.save(`chubuk_history_${new Date().toISOString().split('T')[0]}.pdf`);
};

const pcmToWav = (pcmData: Uint8Array, sampleRate: number = 24000): Blob => {
  const buffer = new ArrayBuffer(44 + pcmData.length);
  const view = new DataView(buffer);

  const writeString = (offset: number, string: string) => {
    for (let i = 0; i < string.length; i++) {
      view.setUint8(offset + i, string.charCodeAt(i));
    }
  };

  writeString(0, 'RIFF');
  view.setUint32(4, 36 + pcmData.length, true);
  writeString(8, 'WAVE');
  writeString(12, 'fmt ');
  view.setUint32(16, 16, true);
  view.setUint16(20, 1, true); // PCM
  view.setUint16(22, 1, true); // Mono
  view.setUint32(24, sampleRate, true);
  view.setUint32(28, sampleRate * 2, true); // Byte rate
  view.setUint16(32, 2, true); // Block align
  view.setUint16(34, 16, true); // Bits per sample
  writeString(36, 'data');
  view.setUint32(40, pcmData.length, true);

  const wavData = new Uint8Array(buffer);
  wavData.set(pcmData, 44);

  return new Blob([wavData], { type: 'audio/wav' });
};

export const downloadAudioForCalculation = async (text: string, filename: string) => {
  try {
    const base64Audio = await getSpeech(text);
    const binaryString = atob(base64Audio);
    const len = binaryString.length;
    const bytes = new Uint8Array(len);
    for (let i = 0; i < len; i++) {
      bytes[i] = binaryString.charCodeAt(i);
    }
    
    const blob = pcmToWav(bytes, 24000);
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `${filename}.wav`;
    a.click();
    URL.revokeObjectURL(url);
  } catch (e) {
    console.error("Download error:", e);
  }
};
