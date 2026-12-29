/**
 * @fileoverview Coupon redemption (for any signed-in user) and coupon
 * administration (for a site admin). The API operations are owned by
 * `@sudobility/consumables_client`'s `ConsumablesApiClient`.
 *
 * The forms are not HTML forms: the browser's `required` / `type` / `min` /
 * `step` checks do not exist on React Native, so the same rules are code
 * here, and each submit button stays disabled until they hold. Enter in a
 * field submits, as it did in the web form.
 */
import { useEffect, useState } from 'react';
import type {
  ConsumablesApiClient,
  CreditCoupon,
} from '@sudobility/consumables_client';
import {
  Alert,
  Box,
  Button,
  Column,
  Heading,
  Input,
  Label,
  Row,
  Text,
  cn,
  type UiKeyboardEvent,
} from '@sudobility/ui/components';

/** One height for a field and the button beside it. */
const FIELD_HEIGHT = 'h-11';

/** `<input type='number' min='1' step='1' required>`: a whole number, 1 or more. */
export function parseCredits(text: string): number | null {
  const trimmed = text.trim();
  if (!/^\d+$/.test(trimmed)) return null;
  const value = Number(trimmed);
  return Number.isSafeInteger(value) && value >= 1 ? value : null;
}

const LOCAL_DATE_TIME = /^(\d{4})-(\d{2})-(\d{2})[ T](\d{2}):(\d{2})$/;

/**
 * `<input type='datetime-local' required>`: a real calendar date and time,
 * `YYYY-MM-DD HH:MM` (or with a `T`), read in the device's time zone as the
 * browser reads its field.
 *
 * Parsed by hand rather than by `new Date(text)`: what an engine makes of a
 * space where ISO 8601 has a `T` is its own business.
 */
export function parseLocalDateTime(text: string): Date | null {
  const match = LOCAL_DATE_TIME.exec(text.trim());
  if (!match) return null;
  const [year, month, day, hour, minute] = match.slice(1).map(Number);
  if (hour > 23 || minute > 59) return null;
  const date = new Date(year, month - 1, day, hour, minute);
  // A day the month does not have rolls over into the next one.
  if (
    date.getFullYear() !== year ||
    date.getMonth() !== month - 1 ||
    date.getDate() !== day
  )
    return null;
  return date;
}

/** `<input type='email'>`: the pattern a browser holds an address to. */
const EMAIL =
  /^[a-zA-Z0-9.!#$%&'*+/=?^_`{|}~-]+@[a-zA-Z0-9](?:[a-zA-Z0-9-]{0,61}[a-zA-Z0-9])?(?:\.[a-zA-Z0-9](?:[a-zA-Z0-9-]{0,61}[a-zA-Z0-9])?)*$/;

/** Calls `submit` when Enter is pressed in a field. */
const onEnter = (submit: () => void) => (event: UiKeyboardEvent) => {
  if (event.key === 'Enter') submit();
};

export interface RedeemCreditCouponPageProps {
  client: ConsumablesApiClient;
  entityId?: string;
  entityName: string;
  onRedeemed?: () => void | Promise<void>;
}

/** Shared coupon redemption UI. The API operation is owned by consumables_client. */
export function RedeemCreditCouponPage({
  client,
  entityId,
  entityName,
  onRedeemed,
}: RedeemCreditCouponPageProps) {
  const [code, setCode] = useState('');
  const [message, setMessage] = useState<{
    ok: boolean;
    text: string;
  } | null>(null);
  const [busy, setBusy] = useState(false);
  const disabled = busy || code.length !== 8;

  async function submit() {
    if (disabled) return;
    setBusy(true);
    setMessage(null);
    try {
      const result = await client.redeemCreditCoupon(code, entityId);
      setCode('');
      await onRedeemed?.();
      setMessage({
        ok: true,
        text: `Added ${result.credits} credits to ${entityName}. New balance: ${result.balance}.`,
      });
    } catch (error) {
      setMessage({
        ok: false,
        text:
          error instanceof Error ? error.message : 'Coupon redemption failed.',
      });
    } finally {
      setBusy(false);
    }
  }

  return (
    <Column spacing='lg' className='mx-auto w-full max-w-4xl'>
      <Column>
        <Heading level={1} size='2xl' weight='semibold'>
          Redeem a credit coupon
        </Heading>
        <Text color='muted' className='mt-1'>
          {`Credits are added to ${entityName}.`}
        </Text>
      </Column>
      {/* Field over button on a phone, beside it from `sm`. */}
      <Box className='flex flex-col gap-3 rounded-lg border border-border p-5 sm:flex-row'>
        <Input
          aria-label='8-character code'
          placeholder='8-character code'
          maxLength={8}
          autoCapitalize='characters'
          autoCorrect='off'
          autoComplete='off'
          enterKeyHint='go'
          value={code}
          onChange={event =>
            setCode(
              event.target.value
                .toUpperCase()
                .replace(/[^A-Z0-9]/g, '')
                .slice(0, 8)
            )
          }
          onKeyDown={onEnter(() => void submit())}
          className={cn(FIELD_HEIGHT, 'min-w-0 flex-1 font-mono uppercase')}
        />
        <Button
          variant='primary'
          disabled={disabled}
          onClick={() => void submit()}
          className={cn(FIELD_HEIGHT, 'shrink-0')}
        >
          {busy ? 'Redeeming…' : 'Redeem'}
        </Button>
      </Box>
      {message && (
        <Alert
          variant={message.ok ? 'success' : 'error'}
          description={message.text}
        />
      )}
    </Column>
  );
}

export interface ManageCreditCouponsPageProps {
  client: ConsumablesApiClient;
  isAdmin: boolean;
}

/**
 * Shared site-admin coupon creation, listing, detail, and redemption history.
 *
 * It does not scroll: place it in the app's scrolling screen (on React
 * Native, a `ScrollView` with the safe-area insets).
 */
export function ManageCreditCouponsPage({
  client,
  isAdmin,
}: ManageCreditCouponsPageProps) {
  const [coupons, setCoupons] = useState<CreditCoupon[]>([]);
  const [selectedCode, setSelectedCode] = useState<string | null>(null);
  const [credits, setCredits] = useState('');
  const [expiresAt, setExpiresAt] = useState('');
  const [email, setEmail] = useState('');
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  const amount = parseCredits(credits);
  const expiry = parseLocalDateTime(expiresAt);
  const targetEmail = email.trim();
  const emailValid = targetEmail === '' || EMAIL.test(targetEmail);
  const createDisabled =
    busy || amount === null || expiry === null || !emailValid;

  async function reload() {
    setCoupons(await client.listCreditCoupons());
  }
  useEffect(() => {
    if (!isAdmin) return;
    let active = true;
    void client
      .listCreditCoupons()
      .then(items => {
        if (active) setCoupons(items);
      })
      .catch(cause => {
        if (active)
          setError(
            cause instanceof Error ? cause.message : 'Could not load coupons.'
          );
      });
    return () => {
      active = false;
    };
  }, [isAdmin, client]);

  async function create() {
    // An invalid form does not submit.
    if (busy || amount === null || expiry === null || !emailValid) return;
    setBusy(true);
    setError(null);
    try {
      const coupon = await client.createCreditCoupon({
        credits: amount,
        expires_at: expiry.toISOString(),
        email: targetEmail || null,
      });
      setSelectedCode(coupon.code);
      setCredits('');
      setExpiresAt('');
      setEmail('');
      await reload();
    } catch (cause) {
      setError(
        cause instanceof Error ? cause.message : 'Coupon creation failed.'
      );
    } finally {
      setBusy(false);
    }
  }

  if (!isAdmin) return null;
  const selected = coupons.find(coupon => coupon.code === selectedCode);
  const submitOnEnter = onEnter(() => void create());

  return (
    <Column spacing='lg' className='mx-auto w-full max-w-4xl'>
      <Column>
        <Heading level={1} size='2xl' weight='semibold'>
          Manage Coupons
        </Heading>
        <Text color='muted' className='mt-1'>
          Create credit coupons and review redemption history.
        </Text>
      </Column>
      {error && <Alert variant='error' description={error} />}
      <Box className='rounded-lg border border-border p-5'>
        <Heading level={2} size='lg' weight='semibold'>
          Create a coupon
        </Heading>
        <Column spacing='sm' className='mt-3'>
          {/* The first two fields share a row from `sm`. */}
          <Box className='flex flex-col gap-3 sm:flex-row'>
            <Column className='sm:flex-1'>
              <Label>Credits</Label>
              <Input
                aria-label='Credits'
                type='number'
                enterKeyHint='go'
                placeholder='1'
                value={credits}
                onChange={event => setCredits(event.target.value)}
                onKeyDown={submitOnEnter}
                className={cn(FIELD_HEIGHT, 'mt-1')}
              />
            </Column>
            <Column className='sm:flex-1'>
              <Label>Expires at</Label>
              <Input
                aria-label='Expires at'
                type='datetime-local'
                enterKeyHint='go'
                placeholder='YYYY-MM-DD HH:MM'
                value={expiresAt}
                onChange={event => setExpiresAt(event.target.value)}
                onKeyDown={submitOnEnter}
                className={cn(FIELD_HEIGHT, 'mt-1')}
              />
            </Column>
          </Box>
          <Column>
            <Label>Restrict to user email (optional)</Label>
            <Input
              aria-label='Restrict to user email (optional)'
              type='email'
              autoComplete='off'
              enterKeyHint='go'
              value={email}
              onChange={event => setEmail(event.target.value)}
              onKeyDown={submitOnEnter}
              className={cn(FIELD_HEIGHT, 'mt-1')}
            />
          </Column>
          <Row>
            <Button
              variant='primary'
              disabled={createDisabled}
              onClick={() => void create()}
              className={FIELD_HEIGHT}
            >
              {busy ? 'Creating…' : 'Create 8-character coupon'}
            </Button>
          </Row>
        </Column>
      </Box>
      <Box className='rounded-lg border border-border p-5'>
        <Heading level={2} size='lg' weight='semibold'>
          Coupons
        </Heading>
        {coupons.length ? (
          <Column className='mt-3'>
            {coupons.map((coupon, index) => (
              <Button
                key={coupon.code}
                variant='ghost'
                onClick={() => setSelectedCode(coupon.code)}
                className={cn(
                  'h-auto w-full justify-between gap-3 rounded-none px-0 py-3',
                  index > 0 && 'border-t border-border'
                )}
              >
                <Text weight='medium' className='font-mono'>
                  {coupon.code}
                </Text>
                <Text size='sm' color='muted'>
                  {`${coupon.credits} credits · ${new Date(coupon.createdAt).toLocaleString()}`}
                </Text>
              </Button>
            ))}
          </Column>
        ) : (
          <Text size='sm' color='muted' className='mt-3'>
            No coupons created yet.
          </Text>
        )}
      </Box>
      {selected && (
        <Box className='rounded-lg border border-border p-5'>
          <Row justify='between' align='start' spacing='sm'>
            <Column className='flex-1'>
              <Heading
                level={2}
                size='xl'
                weight='semibold'
                className='font-mono'
              >
                {selected.code}
              </Heading>
              <Text size='sm' color='muted'>
                Coupon details
              </Text>
            </Column>
            <Button variant='ghost' onClick={() => setSelectedCode(null)}>
              Back to coupons
            </Button>
          </Row>
          {/* Two to a row from `sm`. */}
          <Row wrap spacing='none' className='mt-4 -m-1.5'>
            <Detail label='Credits' value={String(selected.credits)} />
            <Detail
              label='Created'
              value={new Date(selected.createdAt).toLocaleString()}
            />
            <Detail
              label='Expires'
              value={new Date(selected.expiresAt).toLocaleString()}
            />
            <Detail label='Target email' value={selected.email || 'Any user'} />
          </Row>
          <Heading level={3} size='lg' weight='semibold' className='mt-6'>
            Redemption history
          </Heading>
          {selected.history.length ? (
            <Column className='mt-2'>
              {selected.history.map((item, index) => (
                <Row
                  key={`${item.entityId ?? 'scope'}-${item.redeemedAt}-${index}`}
                  wrap
                  justify='between'
                  spacing='sm'
                  className={cn('py-2', index > 0 && 'border-t border-border')}
                >
                  <Text size='sm'>
                    {[
                      item.entityId ? `Workspace ${item.entityId}` : '',
                      item.userId ? ` · ${item.userId}` : '',
                      ` · ${item.credits} credits`,
                    ].join('')}
                  </Text>
                  <Text size='sm'>
                    {new Date(item.redeemedAt).toLocaleString()}
                  </Text>
                </Row>
              ))}
            </Column>
          ) : (
            <Text size='sm' color='muted' className='mt-2'>
              No redemptions yet.
            </Text>
          )}
        </Box>
      )}
    </Column>
  );
}

function Detail({ label, value }: { label: string; value: string }) {
  return (
    <Column className='w-full p-1.5 sm:w-1/2'>
      <Text size='sm' color='muted'>
        {label}
      </Text>
      <Text>{value}</Text>
    </Column>
  );
}
