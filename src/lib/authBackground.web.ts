import type { ImageSourcePropType } from 'react-native';

// Public files are served directly on web, so Metro does not transform the large GIFs.
export const loginBackground: ImageSourcePropType = { uri: '/giphy.gif' };
export const signupBackground: ImageSourcePropType = { uri: '/Cityscape.gif' };
