import React from 'react';
import { Redirect, useLocalSearchParams } from 'expo-router';

/**
 * Redirects Universal/App Links matching https://unarai.com/learn/{slugOrId}
 * to the Course Detail screen (which handles access checks and playback).
 */
export default function LearnDeepLinkRedirect() {
  const { id } = useLocalSearchParams<{ id: string }>();
  return <Redirect href={{ pathname: '/course/[id]', params: { id: String(id || '') } } as never} />;
}
