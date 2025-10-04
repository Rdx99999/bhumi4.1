/**
 * Browser Fingerprinting Utility
 * 
 * Generates a fingerprint based on browser and device characteristics
 * Used for test session validation to prevent session hijacking
 */

interface FingerprintData {
  screen: string;
  timezone: string;
  language: string;
  platform: string;
  canvas: string;
  webgl: string;
  fonts: string;
}

async function hashString(str: string): Promise<string> {
  const encoder = new TextEncoder();
  const data = encoder.encode(str);
  const hashBuffer = await crypto.subtle.digest('SHA-256', data);
  const hashArray = Array.from(new Uint8Array(hashBuffer));
  return hashArray.map(b => b.toString(16).padStart(2, '0')).join('');
}

function getScreenFingerprint(): string {
  return `${screen.width}x${screen.height}x${screen.colorDepth}`;
}

function getTimezoneFingerprint(): string {
  return Intl.DateTimeFormat().resolvedOptions().timeZone;
}

function getLanguageFingerprint(): string {
  return navigator.languages.join(',');
}

function getPlatformFingerprint(): string {
  return navigator.platform;
}

function getCanvasFingerprint(): string {
  try {
    const canvas = document.createElement('canvas');
    const ctx = canvas.getContext('2d');
    
    if (!ctx) return 'unavailable';
    
    canvas.width = 200;
    canvas.height = 50;
    
    ctx.textBaseline = 'top';
    ctx.font = '14px Arial';
    ctx.textBaseline = 'alphabetic';
    ctx.fillStyle = '#f60';
    ctx.fillRect(125, 1, 62, 20);
    ctx.fillStyle = '#069';
    ctx.fillText('Browser Fingerprint 🔒', 2, 15);
    ctx.fillStyle = 'rgba(102, 204, 0, 0.7)';
    ctx.fillText('Security Check', 4, 17);
    
    return canvas.toDataURL();
  } catch {
    return 'unavailable';
  }
}

function getWebGLFingerprint(): string {
  try {
    const canvas = document.createElement('canvas');
    const gl = canvas.getContext('webgl') || canvas.getContext('experimental-webgl');
    
    if (!gl) return 'unavailable';
    
    const debugInfo = (gl as any).getExtension('WEBGL_debug_renderer_info');
    if (!debugInfo) return 'no-debug-info';
    
    const renderer = (gl as any).getParameter(debugInfo.UNMASKED_RENDERER_WEBGL);
    const vendor = (gl as any).getParameter(debugInfo.UNMASKED_VENDOR_WEBGL);
    
    return `${vendor}|${renderer}`;
  } catch {
    return 'unavailable';
  }
}

function getFontsFingerprint(): string {
  const testFonts = [
    'Arial', 'Verdana', 'Times New Roman', 'Courier New',
    'Georgia', 'Palatino', 'Garamond', 'Bookman',
    'Comic Sans MS', 'Trebuchet MS', 'Impact'
  ];
  
  const availableFonts: string[] = [];
  const testString = 'mmmmmmmmmmlli';
  const testSize = '72px';
  const canvas = document.createElement('canvas');
  const ctx = canvas.getContext('2d');
  
  if (!ctx) return 'unavailable';
  
  const baseFonts = ['monospace', 'sans-serif', 'serif'];
  const fontMap: Record<string, { width: number; height: number }> = {};
  
  baseFonts.forEach(baseFont => {
    ctx.font = `${testSize} ${baseFont}`;
    const metrics = ctx.measureText(testString);
    fontMap[baseFont] = {
      width: metrics.width,
      height: metrics.actualBoundingBoxAscent + metrics.actualBoundingBoxDescent
    };
  });
  
  testFonts.forEach(font => {
    let detected = false;
    
    for (const baseFont of baseFonts) {
      ctx.font = `${testSize} '${font}', ${baseFont}`;
      const metrics = ctx.measureText(testString);
      const width = metrics.width;
      const height = metrics.actualBoundingBoxAscent + metrics.actualBoundingBoxDescent;
      
      if (width !== fontMap[baseFont].width || height !== fontMap[baseFont].height) {
        detected = true;
        break;
      }
    }
    
    if (detected) {
      availableFonts.push(font);
    }
  });
  
  return availableFonts.join(',');
}

/**
 * Generate a browser fingerprint
 * Returns a SHA-256 hash of various browser characteristics
 */
export async function generateBrowserFingerprint(): Promise<string> {
  const fingerprintData: FingerprintData = {
    screen: getScreenFingerprint(),
    timezone: getTimezoneFingerprint(),
    language: getLanguageFingerprint(),
    platform: getPlatformFingerprint(),
    canvas: getCanvasFingerprint(),
    webgl: getWebGLFingerprint(),
    fonts: getFontsFingerprint()
  };
  
  const dataString = JSON.stringify(fingerprintData);
  const fingerprint = await hashString(dataString);
  
  return fingerprint;
}

/**
 * Get detailed fingerprint data for debugging/logging
 */
export async function getFingerprintDetails(): Promise<FingerprintData & { hash: string }> {
  const fingerprintData: FingerprintData = {
    screen: getScreenFingerprint(),
    timezone: getTimezoneFingerprint(),
    language: getLanguageFingerprint(),
    platform: getPlatformFingerprint(),
    canvas: getCanvasFingerprint().substring(0, 50) + '...', // Truncate for readability
    webgl: getWebGLFingerprint(),
    fonts: getFontsFingerprint()
  };
  
  const hash = await generateBrowserFingerprint();
  
  return {
    ...fingerprintData,
    hash
  };
}
