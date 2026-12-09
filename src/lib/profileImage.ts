import { Platform } from 'react-native';

export async function imageFormData(uri: string): Promise<FormData> {
  const form = new FormData();
  if (Platform.OS === 'web') {
    const response = await fetch(uri);
    if (!response.ok) throw new Error('Could not read the selected image.');
    const image = await response.blob();
    form.append('image', image, image.type === 'image/png' ? 'profile.png' : 'profile.jpg');
  } else {
    form.append('image', {
      uri,
      name: 'profile.jpg',
      type: 'image/jpeg',
    } as unknown as Blob);
  }
  return form;
}
