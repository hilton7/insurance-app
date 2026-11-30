// The small, dependency-free part of the "qrcode" package that works on phones and the web.
declare module 'qrcode/lib/core/qrcode' {
  const QRCode: {
    create(text: string, options?: { errorCorrectionLevel?: 'L' | 'M' | 'Q' | 'H' }): {
      modules: { size: number; data: Uint8Array };
    };
  };
  export default QRCode;
}
