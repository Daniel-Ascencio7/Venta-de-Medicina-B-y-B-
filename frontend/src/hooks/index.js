import { useContext, useState, useCallback } from 'react';
import { AuthContext } from '@contexts/AuthContext';

// ── useAuth ───────────────────────────────────────────────
export function useAuth() {
  const ctx = useContext(AuthContext);
  if (!ctx) throw new Error('useAuth debe usarse dentro de AuthProvider');
  return ctx;
}

// ── useConfirmModal ───────────────────────────────────────
export function useConfirmModal() {
  const [state, setState] = useState({ open: false, message: '', resolve: null });

  const confirm = useCallback((message) => {
    return new Promise((resolve) => {
      setState({ open: true, message, resolve });
    });
  }, []);

  const handleConfirm = useCallback(() => {
    state.resolve?.(true);
    setState({ open: false, message: '', resolve: null });
  }, [state]);

  const handleCancel = useCallback(() => {
    state.resolve?.(false);
    setState({ open: false, message: '', resolve: null });
  }, [state]);

  return { state, confirm, handleConfirm, handleCancel };
}

export default useAuth;
