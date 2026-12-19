import React from 'react';
import { describe, it, expect, vi } from 'vitest';
import { render, screen, fireEvent } from '@testing-library/react';
import { Sparkles } from 'lucide-react';
import { BaseModal, StatusAlert, LoadingState, EmptyState } from '../index';

describe('Shared UI primitives (common/ui)', () => {
  it('BaseModal renders dialog, closes on Escape and close button, and locks body scroll', () => {
    const onClose = vi.fn();
    const { unmount } = render(
      <BaseModal isOpen title="ტესტ მოდალი" subtitle="ქვესათაური" onClose={onClose}>
        <p>შიგთავსი</p>
      </BaseModal>
    );

    expect(screen.getByRole('dialog')).toBeTruthy();
    expect(screen.getByText('ტესტ მოდალი')).toBeTruthy();
    expect(document.body.style.overflow).toBe('hidden');

    fireEvent.keyDown(window, { key: 'Escape' });
    expect(onClose).toHaveBeenCalledTimes(1);

    fireEvent.click(screen.getByLabelText('დახურვა'));
    expect(onClose).toHaveBeenCalledTimes(2);

    unmount();
    expect(document.body.style.overflow).toBe('');
  });

  it('StatusAlert renders alert role for error variant and calls onDismiss', () => {
    const onDismiss = vi.fn();
    render(<StatusAlert variant="error" message="შეცდომა მოხდა" onDismiss={onDismiss} />);

    expect(screen.getByRole('alert')).toBeTruthy();
    expect(screen.getByText('შეცდომა მოხდა')).toBeTruthy();

    fireEvent.click(screen.getByLabelText('დახურვა'));
    expect(onDismiss).toHaveBeenCalledTimes(1);
  });

  it('LoadingState and EmptyState render cleanly and fire CTA action', () => {
    const onAction = vi.fn();
    render(
      <div>
        <LoadingState label="მონაცემები იტვირთება..." compact />
        <EmptyState
          icon={Sparkles}
          title="ცარიელია"
          description="ჯერ ჩანაწერები არ არის"
          actionLabel="დამატება"
          onAction={onAction}
        />
      </div>
    );

    expect(screen.getByText('მონაცემები იტვირთება...')).toBeTruthy();
    expect(screen.getByText('ცარიელია')).toBeTruthy();

    fireEvent.click(screen.getByText('დამატება'));
    expect(onAction).toHaveBeenCalledTimes(1);
  });
});
