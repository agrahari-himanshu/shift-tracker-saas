import { useCallback, useState } from 'react';
import { Controller } from 'react-hook-form';
import { Dialog, DialogActions, DialogContent, DialogTitle, Typography } from '@mui/material';
import {
  Button,
  MfaCodeField,
  MfaCodeMode,
  MfaQrCode,
  MfaRecoveryCodesReveal,
  MfaSecretReveal,
  StatusBadge,
  TextField,
  useDisclosure,
  useFormValidationState,
  useToast,
} from '@shift-tracker/ui';
import { useMfa } from '../../hooks/useMfa';
import { verifyMfaSchema, VerifyMfaFormValues } from './verifyMfaSchema';
import { disableMfaSchema, DisableMfaFormValues } from './disableMfaSchema';
import { Actions, Header, Root } from './MfaSettingsView.styles';

/**
 * FDD §7.1/§3, TDD §6.8 — account-level MFA settings, shared shape between
 * `web-admin` (Owner/Manager) and `web-platform` (Platform Admin). Enable and
 * disable sit in the same surface with equal prominence (access-symmetry,
 * FDD §7.4) — neither is buried behind the other.
 *
 * Owns only local UI state: which dialog is open and the TOTP/recovery toggle
 * for the disable form. All MFA domain state (in-progress enrollment,
 * one-time recovery codes, enabled flag) lives in `useMfa`/`MfaContext`.
 */
export function MfaSettingsView() {
  const { enrollment, recoveryCodes, isEnabled, isLoading, startEnrollment, confirmEnrollment, disable, cancelEnrollment, acknowledgeRecoveryCodes } =
    useMfa();
  const enrollDialog = useDisclosure();
  const disableDialog = useDisclosure();
  const [disableCodeMode, setDisableCodeMode] = useState<MfaCodeMode>('totp');
  const toast = useToast();

  const {
    control: verifyControl,
    handleSubmit: handleVerifySubmit,
    formState: verifyFormState,
    reset: resetVerifyForm,
  } = useFormValidationState<VerifyMfaFormValues>(verifyMfaSchema, { defaultValues: { code: '' } });

  const {
    control: disableControl,
    handleSubmit: handleDisableSubmit,
    formState: disableFormState,
    reset: resetDisableForm,
  } = useFormValidationState<DisableMfaFormValues>(disableMfaSchema, {
    defaultValues: { password: '', code: '' },
  });

  const handleOpenEnroll = useCallback(async () => {
    enrollDialog.open();
    try {
      await startEnrollment();
    } catch {
      toast.show('Failed to start MFA enrollment', 'error');
      enrollDialog.close();
    }
  }, [enrollDialog, startEnrollment, toast]);

  const handleCloseEnroll = useCallback(() => {
    cancelEnrollment();
    acknowledgeRecoveryCodes();
    resetVerifyForm();
    enrollDialog.close();
  }, [cancelEnrollment, acknowledgeRecoveryCodes, resetVerifyForm, enrollDialog]);

  const submitVerify = handleVerifySubmit(async (values) => {
    try {
      await confirmEnrollment({ code: values.code });
      toast.show('MFA enabled', 'success');
    } catch {
      toast.show('Incorrect code — please try again', 'error');
    }
  });

  const handleFinishEnroll = useCallback(() => {
    acknowledgeRecoveryCodes();
    resetVerifyForm();
    enrollDialog.close();
  }, [acknowledgeRecoveryCodes, resetVerifyForm, enrollDialog]);

  const handleCloseDisable = useCallback(() => {
    resetDisableForm();
    disableDialog.close();
  }, [resetDisableForm, disableDialog]);

  const submitDisable = handleDisableSubmit(async (values) => {
    try {
      await disable(values);
      toast.show('MFA disabled', 'success');
      handleCloseDisable();
    } catch {
      toast.show('Failed to disable MFA — check your password and code', 'error');
    }
  });

  return (
    <Root>
      <Header>
        <Typography variant="h6">Two-factor authentication</Typography>
        <StatusBadge label={isEnabled ? 'Enabled' : 'Disabled'} color={isEnabled ? 'success' : 'default'} />
      </Header>
      <Typography variant="body2" color="text.secondary">
        Require an authenticator app code (or a saved recovery code) in addition to your
        password when logging in.
      </Typography>
      <Actions>
        {isEnabled ? (
          <Button variant="outlined" color="error" onClick={disableDialog.open}>
            Disable MFA
          </Button>
        ) : (
          <Button variant="contained" isLoading={isLoading} onClick={handleOpenEnroll}>
            Enable MFA
          </Button>
        )}
      </Actions>

      <Dialog open={enrollDialog.isOpen} onClose={handleCloseEnroll} maxWidth="sm" fullWidth>
        <DialogTitle>Enable two-factor authentication</DialogTitle>
        <DialogContent>
          {recoveryCodes ? (
            <MfaRecoveryCodesReveal recoveryCodes={recoveryCodes} />
          ) : enrollment ? (
            <Root>
              <Typography variant="body2">
                Scan this QR code with your authenticator app (e.g. Google Authenticator, Authy).
              </Typography>
              <MfaQrCode otpauthUri={enrollment.otpauthUri} />
              <MfaSecretReveal secret={enrollment.secret} />
              <Controller
                name="code"
                control={verifyControl}
                render={({ field }) => (
                  <TextField
                    label="Authenticator code"
                    value={field.value}
                    onChange={field.onChange}
                    error={verifyFormState.errors.code?.message}
                    disabled={isLoading}
                  />
                )}
              />
            </Root>
          ) : (
            <Typography variant="body2">Generating your enrollment secret…</Typography>
          )}
        </DialogContent>
        <DialogActions>
          {recoveryCodes ? (
            <Button variant="contained" onClick={handleFinishEnroll}>
              Done — I've saved these codes
            </Button>
          ) : (
            <>
              <Button variant="text" onClick={handleCloseEnroll} disabled={isLoading}>
                Cancel
              </Button>
              <Button variant="contained" isLoading={isLoading} disabled={!enrollment} onClick={submitVerify}>
                Verify
              </Button>
            </>
          )}
        </DialogActions>
      </Dialog>

      <Dialog open={disableDialog.isOpen} onClose={handleCloseDisable} maxWidth="sm" fullWidth>
        <DialogTitle>Disable two-factor authentication</DialogTitle>
        <DialogContent>
          <Root>
            <Typography variant="body2" color="text.secondary">
              Confirm your password and a current code to disable MFA.
            </Typography>
            <Controller
              name="password"
              control={disableControl}
              render={({ field }) => (
                <TextField
                  label="Password"
                  type="password"
                  value={field.value}
                  onChange={field.onChange}
                  error={disableFormState.errors.password?.message}
                  disabled={isLoading}
                  autoComplete="current-password"
                />
              )}
            />
            <Controller
              name="code"
              control={disableControl}
              render={({ field }) => (
                <MfaCodeField
                  mode={disableCodeMode}
                  value={field.value}
                  onChange={field.onChange}
                  onToggleMode={() => setDisableCodeMode((m) => (m === 'totp' ? 'recovery' : 'totp'))}
                  error={disableFormState.errors.code?.message}
                  disabled={isLoading}
                />
              )}
            />
          </Root>
        </DialogContent>
        <DialogActions>
          <Button variant="text" onClick={handleCloseDisable} disabled={isLoading}>
            Cancel
          </Button>
          <Button variant="contained" color="error" isLoading={isLoading} onClick={submitDisable}>
            Disable MFA
          </Button>
        </DialogActions>
      </Dialog>
    </Root>
  );
}
