import React from 'react';
import { LucideIcon } from 'lucide-react';

export type LucidVariant = 
  | 'gold'
  | 'maroon'
  | 'emerald'
  | 'saffron'
  | 'rose'
  | 'sapphire'
  | 'charcoal';

interface LucidIconProps {
  icon: LucideIcon;
  variant?: LucidVariant;
  size?: 'xs' | 'sm' | 'md' | 'lg' | 'xl';
  className?: string;
  badge?: boolean;
  pulse?: boolean;
  glow?: boolean;
}

const variantStyles: Record<LucidVariant, {
  iconColor: string;
  bgColor: string;
  borderColor: string;
  glowShadow: string;
}> = {
  gold: {
    iconColor: 'text-amber-600 dark:text-amber-400',
    bgColor: 'bg-amber-500/10',
    borderColor: 'border-amber-400/20',
    glowShadow: 'shadow-sm',
  },
  maroon: {
    iconColor: 'text-rose-700 dark:text-rose-300',
    bgColor: 'bg-rose-700/10',
    borderColor: 'border-rose-600/20',
    glowShadow: 'shadow-sm',
  },
  emerald: {
    iconColor: 'text-emerald-600 dark:text-emerald-400',
    bgColor: 'bg-emerald-600/10',
    borderColor: 'border-emerald-500/20',
    glowShadow: 'shadow-sm',
  },
  saffron: {
    iconColor: 'text-orange-600 dark:text-orange-400',
    bgColor: 'bg-orange-500/10',
    borderColor: 'border-orange-500/20',
    glowShadow: 'shadow-sm',
  },
  rose: {
    iconColor: 'text-pink-600 dark:text-pink-300',
    bgColor: 'bg-pink-500/10',
    borderColor: 'border-pink-500/20',
    glowShadow: 'shadow-sm',
  },
  sapphire: {
    iconColor: 'text-indigo-600 dark:text-indigo-300',
    bgColor: 'bg-indigo-600/10',
    borderColor: 'border-indigo-500/20',
    glowShadow: 'shadow-sm',
  },
  charcoal: {
    iconColor: 'text-stone-700 dark:text-stone-300',
    bgColor: 'bg-stone-500/10',
    borderColor: 'border-stone-400/20',
    glowShadow: 'shadow-sm',
  },
};

const sizeStyles = {
  xs: { box: 'w-6 h-6 rounded-md', icon: 13 },
  sm: { box: 'w-8 h-8 rounded-lg', icon: 16 },
  md: { box: 'w-10 h-10 rounded-xl', icon: 20 },
  lg: { box: 'w-12 h-12 rounded-2xl', icon: 24 },
  xl: { box: 'w-16 h-16 rounded-2xl', icon: 32 },
};

export const LucidIcon: React.FC<LucidIconProps> = ({
  icon: IconComponent,
  variant = 'gold',
  size = 'md',
  className = '',
  badge = true,
  pulse = false,
  glow = false,
}) => {
  const currentVariant = variantStyles[variant];
  const currentSize = sizeStyles[size];

  if (!badge) {
    return (
      <IconComponent
        size={currentSize.icon}
        className={`${currentVariant.iconColor} ${className}`}
      />
    );
  }

  return (
    <div
      className={`relative inline-flex items-center justify-center border transition-all duration-300 ${
        currentSize.box
      } ${currentVariant.bgColor} ${currentVariant.borderColor} ${
        glow ? currentVariant.glowShadow : ''
      } ${className}`}
    >
      <IconComponent
        size={currentSize.icon}
        className={`${currentVariant.iconColor} transition-transform duration-300 group-hover:scale-110`}
      />
    </div>
  );
};
