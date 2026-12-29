// Consumer fixture for issue #265: type-checks the built `dist` as an external
// package would see it (resolved through package.json `exports` self-reference).
import {
  Avatar,
  Button,
  type ButtonProps,
  ButtonView,
  ElementSize,
  useDebounce,
} from 'chop-logic-components';

export const components = [Avatar, Button] as const;
export const enums = [ButtonView, ElementSize] as const;
export const hooks = [useDebounce] as const;
export type Props = ButtonProps;
