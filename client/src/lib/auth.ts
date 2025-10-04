
// Store minimal participant data in sessionStorage (not sensitive)
// Actual authentication happens via HttpOnly cookie
export function getParticipant() {
  const participantData = sessionStorage.getItem('participant');
  return participantData ? JSON.parse(participantData) : null;
}

export function setParticipant(participant: any) {
  // Only store non-sensitive data in sessionStorage
  const safeData = {
    id: participant.id,
    participant_id: participant.participant_id,
    full_name: participant.full_name,
    email: participant.email,
    status: participant.status
  };
  sessionStorage.setItem('participant', JSON.stringify(safeData));
}

export function clearParticipant() {
  sessionStorage.removeItem('participant');
  sessionStorage.removeItem('csrf_token');
}

// CSRF Token Management
export function getCSRFToken(): string | null {
  return sessionStorage.getItem('csrf_token');
}

export function setCSRFToken(token: string) {
  sessionStorage.setItem('csrf_token', token);
}

// Get CSRF token from cookie (for verification)
export function getCSRFCookie(): string | null {
  const cookies = document.cookie.split(';');
  for (const cookie of cookies) {
    const [key, value] = cookie.trim().split('=');
    if (key === 'csrf_token') {
      return value;
    }
  }
  return null;
}

export async function logout() {
  try {
    await fetch('/api/participants/logout', {
      method: 'POST',
      credentials: 'include' // Important: include cookies
    });
    clearParticipant();
    window.location.href = '/participant/login';
  } catch (error) {
    console.error('Logout error:', error);
    clearParticipant();
    window.location.href = '/participant/login';
  }
}

export async function verifySession(): Promise<boolean> {
  try {
    const response = await fetch('/api/participants/verify-session', {
      method: 'GET',
      credentials: 'include'
    });
    const data = await response.json();
    return data.success && data.data?.valid;
  } catch (error) {
    console.error('Session verification error:', error);
    return false;
  }
}

export async function refreshToken(): Promise<boolean> {
  try {
    const csrfToken = getCSRFToken();
    const headers: Record<string, string> = {
      'Content-Type': 'application/json',
    };
    
    if (csrfToken) {
      headers['X-CSRF-Token'] = csrfToken;
    }

    const response = await fetch('/api/participants/refresh-token', {
      method: 'POST',
      credentials: 'include',
      headers
    });
    
    const data = await response.json();
    
    if (data.success) {
      // Update stored participant data
      setParticipant(data.data.participant);
      
      // Update CSRF token
      if (data.data.csrfToken) {
        setCSRFToken(data.data.csrfToken);
      }
      
      return true;
    }
    
    return false;
  } catch (error) {
    console.error('Token refresh error:', error);
    return false;
  }
}

// Auto-refresh token before it expires (call this periodically)
export function setupTokenRefresh() {
  // Refresh token every 20 hours (before 24h expiry)
  const refreshInterval = 20 * 60 * 60 * 1000; // 20 hours in milliseconds
  
  setInterval(async () => {
    if (isAuthenticated()) {
      const refreshed = await refreshToken();
      if (!refreshed) {
        console.warn('Token refresh failed, redirecting to login');
        await logout();
      }
    }
  }, refreshInterval);
}

export function isAuthenticated(): boolean {
  return getParticipant() !== null;
}
