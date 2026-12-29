/**
 * The coupon pages: the same client calls with the same arguments as the
 * web form made, and the rules the browser used to enforce (`required`,
 * `type`, `min`, `step`) held in code before `createCreditCoupon` is ever
 * reached, so they hold on React Native too.
 */
import { describe, it, expect, vi } from 'vitest';
import { fireEvent, render, screen, waitFor } from '@testing-library/react';
import type {
  ConsumablesApiClient,
  CreditCoupon,
} from '@sudobility/consumables_client';
import {
  ManageCreditCouponsPage,
  RedeemCreditCouponPage,
} from '../src/CreditCouponPages';

type MockClient = {
  redeemCreditCoupon: ReturnType<typeof vi.fn>;
  createCreditCoupon: ReturnType<typeof vi.fn>;
  listCreditCoupons: ReturnType<typeof vi.fn>;
};

function mockClient(overrides: Partial<MockClient> = {}): MockClient {
  return {
    redeemCreditCoupon: vi.fn().mockResolvedValue({ credits: 5, balance: 12 }),
    createCreditCoupon: vi.fn().mockResolvedValue({ code: 'NEWCODE1' }),
    listCreditCoupons: vi.fn().mockResolvedValue([]),
    ...overrides,
  };
}

const asClient = (client: MockClient) =>
  client as unknown as ConsumablesApiClient;

const field = (label: string) =>
  screen.getByLabelText(label, { selector: 'input' }) as HTMLInputElement;
const type = (label: string, value: string) =>
  fireEvent.change(field(label), { target: { value } });
const button = (name: string) => screen.getByRole('button', { name });
const headings = () =>
  screen.getAllByRole('heading').map(node => node.textContent);

describe('RedeemCreditCouponPage', () => {
  const renderRedeem = (
    client = mockClient(),
    props: Partial<Parameters<typeof RedeemCreditCouponPage>[0]> = {}
  ) =>
    render(
      <RedeemCreditCouponPage
        client={asClient(client)}
        entityName='Acme'
        {...props}
      />
    );

  it('takes the code without capitalizing, correcting or autofilling it', () => {
    renderRedeem();
    const code = field('8-character code');
    expect(code).toHaveAttribute('autocapitalize', 'characters');
    expect(code).toHaveAttribute('autocorrect', 'off');
    expect(code).toHaveAttribute('autocomplete', 'off');
  });

  it('says what it is and where the credits go', () => {
    renderRedeem();
    expect(headings()).toEqual(['Redeem a credit coupon']);
    expect(screen.getByText('Credits are added to Acme.')).toBeInTheDocument();
    expect(field('8-character code').placeholder).toBe('8-character code');
  });

  it('keeps the code to eight upper-case letters and digits', () => {
    renderRedeem();
    type('8-character code', 'ab-12 cd!34xyz');
    expect(field('8-character code').value).toBe('AB12CD34');
  });

  it('cannot be submitted until the code has eight characters', () => {
    const client = mockClient();
    renderRedeem(client);
    expect(button('Redeem')).toBeDisabled();

    type('8-character code', 'ABCD123');
    expect(button('Redeem')).toBeDisabled();
    fireEvent.keyDown(field('8-character code'), { key: 'Enter' });
    expect(client.redeemCreditCoupon).not.toHaveBeenCalled();

    type('8-character code', 'ABCD1234');
    expect(button('Redeem')).toBeEnabled();
  });

  it('redeems the code for the entity, then reports the new balance', async () => {
    const client = mockClient();
    const onRedeemed = vi.fn().mockResolvedValue(undefined);
    renderRedeem(client, { entityId: 'ent_1', onRedeemed });
    type('8-character code', 'abcd1234');
    fireEvent.click(button('Redeem'));

    expect(
      await screen.findByText('Added 5 credits to Acme. New balance: 12.')
    ).toBeInTheDocument();
    expect(client.redeemCreditCoupon).toHaveBeenCalledTimes(1);
    expect(client.redeemCreditCoupon).toHaveBeenCalledWith('ABCD1234', 'ent_1');
    expect(onRedeemed).toHaveBeenCalledTimes(1);
    expect(field('8-character code').value).toBe('');
  });

  it('submits on Enter, as the web form did', async () => {
    const client = mockClient();
    renderRedeem(client);
    type('8-character code', 'ABCD1234');
    fireEvent.keyDown(field('8-character code'), { key: 'Enter' });
    await waitFor(() =>
      expect(client.redeemCreditCoupon).toHaveBeenCalledWith(
        'ABCD1234',
        undefined
      )
    );
  });

  it('says it is redeeming, and cannot be pressed twice', async () => {
    let finish: (value: {
      credits: number;
      balance: number;
    }) => void = () => {};
    const client = mockClient({
      redeemCreditCoupon: vi.fn(
        () => new Promise(resolve => (finish = resolve))
      ),
    });
    renderRedeem(client);
    type('8-character code', 'ABCD1234');
    fireEvent.click(button('Redeem'));

    const busy = button('Redeeming…');
    expect(busy).toBeDisabled();
    fireEvent.click(busy);
    fireEvent.keyDown(field('8-character code'), { key: 'Enter' });
    expect(client.redeemCreditCoupon).toHaveBeenCalledTimes(1);

    finish({ credits: 5, balance: 12 });
    expect(await screen.findByRole('button', { name: 'Redeem' })).toBeTruthy();
  });

  it('shows why a redemption failed, and keeps the code', async () => {
    const onRedeemed = vi.fn();
    renderRedeem(
      mockClient({
        redeemCreditCoupon: vi
          .fn()
          .mockRejectedValue(new Error('Coupon expired')),
      }),
      { onRedeemed }
    );
    type('8-character code', 'ABCD1234');
    fireEvent.click(button('Redeem'));

    expect(await screen.findByRole('alert')).toHaveTextContent(
      'Coupon expired'
    );
    expect(field('8-character code').value).toBe('ABCD1234');
    expect(onRedeemed).not.toHaveBeenCalled();
  });

  it('falls back to a plain message for a failure that is not an Error', async () => {
    renderRedeem(
      mockClient({ redeemCreditCoupon: vi.fn().mockRejectedValue('nope') })
    );
    type('8-character code', 'ABCD1234');
    fireEvent.click(button('Redeem'));
    expect(await screen.findByRole('alert')).toHaveTextContent(
      'Coupon redemption failed.'
    );
  });
});

const coupons: CreditCoupon[] = [
  {
    code: 'AAAA1111',
    credits: 10,
    expiresAt: '2027-01-31T09:30:00.000Z',
    email: null,
    createdAt: '2026-11-01T08:00:00.000Z',
    history: [],
  },
  {
    code: 'BBBB2222',
    credits: 50,
    expiresAt: '2027-06-30T12:00:00.000Z',
    email: 'ada@example.com',
    createdAt: '2026-11-02T08:00:00.000Z',
    history: [
      {
        entityId: 'ent_1',
        userId: 'user_1',
        credits: 50,
        redeemedAt: '2026-11-03T10:00:00.000Z',
      },
      {
        entityId: null,
        userId: null,
        credits: 50,
        redeemedAt: '2026-11-04T10:00:00.000Z',
      },
    ],
  },
];

const local = (iso: string) => new Date(iso).toLocaleString();

async function renderManage(client: MockClient, isAdmin = true) {
  const result = render(
    <ManageCreditCouponsPage client={asClient(client)} isAdmin={isAdmin} />
  );
  if (isAdmin)
    await waitFor(() => expect(client.listCreditCoupons).toHaveBeenCalled());
  await Promise.resolve();
  return result;
}

function fillForm(values: {
  credits?: string;
  expiresAt?: string;
  email?: string;
}) {
  if (values.credits !== undefined) type('Credits', values.credits);
  if (values.expiresAt !== undefined) type('Expires at', values.expiresAt);
  if (values.email !== undefined)
    type('Restrict to user email (optional)', values.email);
}

const createButton = () => button('Create 8-character coupon');

describe('ManageCreditCouponsPage', () => {
  it('renders nothing, and asks for nothing, for someone who is not an admin', async () => {
    const client = mockClient();
    const { container } = await renderManage(client, false);
    expect(container.innerHTML).toBe('');
    expect(client.listCreditCoupons).not.toHaveBeenCalled();
  });

  it('gives each field its input type (keyboard and autofill on RN)', async () => {
    await renderManage(mockClient());
    expect(field('Credits')).toHaveAttribute('type', 'number');
    expect(field('Expires at')).toHaveAttribute('type', 'datetime-local');
    expect(field('Restrict to user email (optional)')).toHaveAttribute(
      'type',
      'email'
    );
  });

  it('prints its sections and copy', async () => {
    await renderManage(mockClient());
    expect(headings()).toEqual([
      'Manage Coupons',
      'Create a coupon',
      'Coupons',
    ]);
    expect(
      screen.getByText('Create credit coupons and review redemption history.')
    ).toBeInTheDocument();
    expect(
      await screen.findByText('No coupons created yet.')
    ).toBeInTheDocument();
  });

  it('lists the coupons the client returns', async () => {
    const client = mockClient({
      listCreditCoupons: vi.fn().mockResolvedValue(coupons),
    });
    await renderManage(client);
    expect(await screen.findByText('AAAA1111')).toBeInTheDocument();
    expect(client.listCreditCoupons).toHaveBeenCalledTimes(1);
    expect(
      screen.getByText(`10 credits · ${local(coupons[0].createdAt)}`)
    ).toBeInTheDocument();
    expect(
      screen.getByText(`50 credits · ${local(coupons[1].createdAt)}`)
    ).toBeInTheDocument();
  });

  it('shows why the list failed to load', async () => {
    const failing = await renderManage(
      mockClient({
        listCreditCoupons: vi.fn().mockRejectedValue(new Error('Forbidden')),
      })
    );
    expect(await screen.findByRole('alert')).toHaveTextContent('Forbidden');
    failing.unmount();

    await renderManage(
      mockClient({ listCreditCoupons: vi.fn().mockRejectedValue('nope') })
    );
    expect(await screen.findByRole('alert')).toHaveTextContent(
      'Could not load coupons.'
    );
  });

  it('creates a coupon with the web form’s arguments, then shows it', async () => {
    const created: CreditCoupon = {
      code: 'NEWCODE1',
      credits: 25,
      expiresAt: new Date(2027, 0, 31, 9, 30).toISOString(),
      email: null,
      createdAt: '2026-11-18T08:00:00.000Z',
      history: [],
    };
    const client = mockClient({
      listCreditCoupons: vi
        .fn()
        .mockResolvedValueOnce(coupons)
        .mockResolvedValueOnce([...coupons, created]),
    });
    await renderManage(client);

    fillForm({ credits: '25', expiresAt: '2027-01-31 09:30' });
    fireEvent.click(createButton());

    expect(await screen.findByText('Coupon details')).toBeInTheDocument();
    expect(client.createCreditCoupon).toHaveBeenCalledTimes(1);
    expect(client.createCreditCoupon).toHaveBeenCalledWith({
      credits: 25,
      // Local time, as the web's datetime-local field was read.
      expires_at: new Date(2027, 0, 31, 9, 30).toISOString(),
      email: null,
    });
    // The form is cleared, the list reloaded, the new coupon selected.
    expect(field('Credits').value).toBe('');
    expect(field('Expires at').value).toBe('');
    expect(client.listCreditCoupons).toHaveBeenCalledTimes(2);
    expect(headings()).toEqual([
      'Manage Coupons',
      'Create a coupon',
      'Coupons',
      'NEWCODE1',
      'Redemption history',
    ]);
  });

  it('sends the trimmed email a coupon is restricted to', async () => {
    const client = mockClient();
    await renderManage(client);
    fillForm({
      credits: '5',
      expiresAt: '2027-01-31T09:30',
      email: '  ada@example.com ',
    });
    fireEvent.click(createButton());
    await waitFor(() =>
      expect(client.createCreditCoupon).toHaveBeenCalledWith({
        credits: 5,
        expires_at: new Date(2027, 0, 31, 9, 30).toISOString(),
        email: 'ada@example.com',
      })
    );
  });

  describe('holds the form to the rules the browser used to enforce', () => {
    const valid = { credits: '25', expiresAt: '2027-01-31 09:30' };

    it.each([
      ['no credits', { ...valid, credits: '' }],
      ['zero credits', { ...valid, credits: '0' }],
      ['a fraction of a credit', { ...valid, credits: '2.5' }],
      ['negative credits', { ...valid, credits: '-5' }],
      ['credits that are not a number', { ...valid, credits: 'ten' }],
      ['no expiry', { ...valid, expiresAt: '' }],
      ['an expiry without a time', { ...valid, expiresAt: '2027-01-31' }],
      [
        'a day the month does not have',
        { ...valid, expiresAt: '2027-02-30 09:30' },
      ],
      [
        'a month the year does not have',
        { ...valid, expiresAt: '2027-13-01 09:30' },
      ],
      [
        'an hour the day does not have',
        { ...valid, expiresAt: '2027-01-31 24:00' },
      ],
      ['an expiry that is not a date', { ...valid, expiresAt: 'next week' }],
      ['an email that is not one', { ...valid, email: 'ada@' }],
    ])('does not submit with %s', async (_name, values) => {
      const client = mockClient();
      await renderManage(client);
      fillForm(values);
      expect(createButton()).toBeDisabled();
      fireEvent.click(createButton());
      fireEvent.keyDown(field('Credits'), { key: 'Enter' });
      await Promise.resolve();
      expect(client.createCreditCoupon).not.toHaveBeenCalled();
    });

    it('submits once every field is valid', async () => {
      await renderManage(mockClient());
      expect(createButton()).toBeDisabled();
      fillForm(valid);
      expect(createButton()).toBeEnabled();
    });
  });

  it('says it is creating, and cannot be pressed twice', async () => {
    let finish: (value: { code: string }) => void = () => {};
    const client = mockClient({
      createCreditCoupon: vi.fn(
        () => new Promise(resolve => (finish = resolve))
      ),
    });
    await renderManage(client);
    fillForm({ credits: '25', expiresAt: '2027-01-31 09:30' });
    fireEvent.click(createButton());

    const busy = button('Creating…');
    expect(busy).toBeDisabled();
    fireEvent.click(busy);
    expect(client.createCreditCoupon).toHaveBeenCalledTimes(1);

    finish({ code: 'NEWCODE1' });
    expect(
      await screen.findByRole('button', { name: 'Create 8-character coupon' })
    ).toBeTruthy();
  });

  it('shows why a coupon was not created, and keeps the form', async () => {
    const client = mockClient({
      createCreditCoupon: vi.fn().mockRejectedValue(new Error('Not allowed')),
    });
    await renderManage(client);
    fillForm({ credits: '25', expiresAt: '2027-01-31 09:30' });
    fireEvent.click(createButton());

    expect(await screen.findByRole('alert')).toHaveTextContent('Not allowed');
    expect(field('Credits').value).toBe('25');
    expect(client.listCreditCoupons).toHaveBeenCalledTimes(1);
  });

  it('falls back to a plain message for a failure that is not an Error', async () => {
    await renderManage(
      mockClient({ createCreditCoupon: vi.fn().mockRejectedValue('nope') })
    );
    fillForm({ credits: '25', expiresAt: '2027-01-31 09:30' });
    fireEvent.click(createButton());
    expect(await screen.findByRole('alert')).toHaveTextContent(
      'Coupon creation failed.'
    );
  });

  it('opens a coupon’s details and redemption history, and closes them', async () => {
    await renderManage(
      mockClient({ listCreditCoupons: vi.fn().mockResolvedValue(coupons) })
    );
    fireEvent.click(await screen.findByText('BBBB2222'));

    expect(screen.getByText('Coupon details')).toBeInTheDocument();
    expect(screen.getByRole('heading', { name: 'BBBB2222' })).toBeTruthy();
    for (const text of [
      'Credits',
      '50',
      'Created',
      local(coupons[1].createdAt),
      'Expires',
      local(coupons[1].expiresAt),
      'Target email',
      'ada@example.com',
      'Workspace ent_1 · user_1 · 50 credits',
      local(coupons[1].history[0].redeemedAt),
      ' · 50 credits',
      local(coupons[1].history[1].redeemedAt),
    ]) {
      expect(
        screen.getAllByText((_, node) => node?.textContent === text).length,
        text
      ).toBeGreaterThan(0);
    }

    fireEvent.click(button('Back to coupons'));
    expect(screen.queryByText('Coupon details')).toBeNull();
  });

  it('says so when a coupon is open to anyone and has not been redeemed', async () => {
    await renderManage(
      mockClient({ listCreditCoupons: vi.fn().mockResolvedValue(coupons) })
    );
    fireEvent.click(await screen.findByText('AAAA1111'));
    expect(screen.getByText('Any user')).toBeInTheDocument();
    expect(screen.getByText('No redemptions yet.')).toBeInTheDocument();
  });
});
