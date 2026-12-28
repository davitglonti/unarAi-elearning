import React from 'react';
import { Redirect, useLocalSearchParams } from 'expo-router';

/**
 * Redirects Universal/App Links matching https://unarai.com/courses/{slugOrId}
 * directly to the native Course Detail screen.
 */
export default function CourseDeepLinkRedirect() {
  const { id } = useLocalSearchParams<{ id: string }>();
  return <Redirect href={{ pathname: '/course/[id]', params: { id: String(id || '') } } as never} />;
}
