import React from 'react';
import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest';
import { render, screen } from '@testing-library/react';
import ErrorBoundary from '../ErrorBoundary';

function Bomb({ error }) {
  throw error;
}

describe('ErrorBoundary', () => {
  let consoleErrorSpy;

  beforeEach(() => {
    consoleErrorSpy = vi.spyOn(console, 'error').mockImplementation(() => {});
  });

  afterEach(() => {
    consoleErrorSpy.mockRestore();
  });

  it('renders children when no error is thrown', () => {
    render(
      <ErrorBoundary>
        <div>Healthy App</div>
      </ErrorBoundary>
    );
    expect(screen.getByText('Healthy App')).toBeInTheDocument();
  });

  it('renders Georgian fallback UI on runtime errors', () => {
    render(
      <ErrorBoundary>
        <Bomb error={new Error('Boom!')} />
      </ErrorBoundary>
    );
    expect(screen.getByText('დაფიქსირდა ტექნიკური ხარვეზი')).toBeInTheDocument();
    expect(screen.getByRole('button', { name: /განაახლე გვერდი/i })).toBeInTheDocument();
    expect(screen.getByRole('button', { name: /მთავარ გვერდზე/i })).toBeInTheDocument();
  });

  it('detects lazy chunk load errors and displays update prompt', () => {
    render(
      <ErrorBoundary>
        <Bomb error={new Error('Failed to fetch dynamically imported module: /assets/Chunk.js')} />
      </ErrorBoundary>
    );
    expect(screen.getByText('გვერდის ახალი ვერსია ხელმისაწვდომია')).toBeInTheDocument();
    expect(screen.getByRole('button', { name: /განაახლე გვერდი/i })).toBeInTheDocument();
  });
});
