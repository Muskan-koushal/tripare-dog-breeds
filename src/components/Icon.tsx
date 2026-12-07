import React from 'react';
import Svg, { Circle, Ellipse, Path } from 'react-native-svg';

export type IconName =
  | 'search'
  | 'sliders'
  | 'check'
  | 'chevronLeft'
  | 'chevronRight'
  | 'arrowRight'
  | 'cloudOff'
  | 'alert'
  | 'close'
  | 'paw'
  | 'share';

interface Props {
  name: IconName;
  size?: number;
  color: string;
  strokeWidth?: number;
}

/** Stroke icons drawn with react-native-svg; decorative, so hidden from a11y. */
export function Icon({ name, size = 22, color, strokeWidth = 2.2 }: Props) {
  const common = {
    fill: 'none',
    stroke: color,
    strokeWidth,
    strokeLinecap: 'round' as const,
    strokeLinejoin: 'round' as const,
  };
  return (
    <Svg width={size} height={size} viewBox="0 0 24 24" accessibilityElementsHidden importantForAccessibility="no-hide-descendants">
      {name === 'search' && (
        <>
          <Circle cx={11} cy={11} r={7} {...common} />
          <Path d="m20 20-3.5-3.5" {...common} />
        </>
      )}
      {name === 'sliders' && (
        <>
          <Path d="M4 6h10M18 6h2M4 12h4M12 12h8M4 18h12" {...common} />
          <Circle cx={16} cy={6} r={2} {...common} />
          <Circle cx={10} cy={12} r={2} {...common} />
          <Circle cx={18} cy={18} r={2} {...common} />
        </>
      )}
      {name === 'check' && <Path d="M20 6 9 17l-5-5" {...common} />}
      {name === 'chevronLeft' && <Path d="m15 6-6 6 6 6" {...common} />}
      {name === 'chevronRight' && <Path d="m9 6 6 6-6 6" {...common} />}
      {name === 'arrowRight' && <Path d="M5 12h14M13 6l6 6-6 6" {...common} />}
      {name === 'share' && (
        <>
          <Circle cx={18} cy={5} r={2.5} {...common} />
          <Circle cx={6} cy={12} r={2.5} {...common} />
          <Circle cx={18} cy={19} r={2.5} {...common} />
          <Path d="m8.2 10.8 7.6-4.4M8.2 13.2l7.6 4.4" {...common} />
        </>
      )}
      {name === 'close' && <Path d="M6 6l12 12M18 6 6 18" {...common} />}
      {name === 'alert' && (
        <>
          <Circle cx={12} cy={12} r={9} {...common} />
          <Path d="M12 7.5v5M12 16.2v.3" {...common} />
        </>
      )}
      {name === 'cloudOff' && (
        <>
          <Path d="M2 2l20 20" {...common} />
          <Path d="M5.8 8.6A5 5 0 0 0 7 18h10" {...common} />
          <Path d="M9.5 5.4A6 6 0 0 1 18 10a4 4 0 0 1 2.6 7" {...common} />
        </>
      )}
      {name === 'paw' && (
        <>
          <Ellipse cx={6} cy={10} rx={2} ry={2.6} fill={color} />
          <Ellipse cx={10} cy={6} rx={2} ry={2.6} fill={color} />
          <Ellipse cx={14} cy={6} rx={2} ry={2.6} fill={color} />
          <Ellipse cx={18} cy={10} rx={2} ry={2.6} fill={color} />
          <Path d="M12 11.5c-2.8 0-5.5 3.6-5.5 6 0 1.6 1.4 2.4 3 2 1-.3 1.7-.6 2.5-.6s1.5.3 2.5.6c1.6.4 3-.4 3-2 0-2.4-2.7-6-5.5-6z" fill={color} />
        </>
      )}
    </Svg>
  );
}
