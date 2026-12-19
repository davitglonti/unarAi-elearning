import {
  Award,
  BarChart3,
  Bot,
  Briefcase,
  Building2,
  Calendar,
  Compass,
  FileText,
  Layers,
  Lock,
  Mic,
  QrCode,
  Repeat,
  ShieldCheck,
  Sparkles,
  Target,
  TrendingUp,
  Users,
  Zap,
} from 'lucide-react';

export const CMS_ICON_MAP = {
  Award,
  BarChart3,
  Bot,
  Briefcase,
  Building2,
  Calendar,
  Compass,
  FileText,
  Layers,
  Lock,
  Mic,
  QrCode,
  Repeat,
  ShieldCheck,
  Sparkles,
  Target,
  TrendingUp,
  Users,
  Zap,
};

export const HIRE_CMS_ICON_OPTIONS = [
  'FileText',
  'Mic',
  'ShieldCheck',
  'TrendingUp',
  'Layers',
  'BarChart3',
  'QrCode',
  'Lock',
  'Sparkles',
  'Award',
  'Briefcase',
  'Target',
  'Zap',
];

export const BUSINESS_CMS_ICON_OPTIONS = [
  'Layers',
  'Bot',
  'Repeat',
  'BarChart3',
  'Award',
  'FileText',
  'Building2',
  'Briefcase',
  'Users',
  'Sparkles',
  'ShieldCheck',
];

export function resolveCmsIcon(name, Fallback = Sparkles) {
  return CMS_ICON_MAP[name] || Fallback;
}
