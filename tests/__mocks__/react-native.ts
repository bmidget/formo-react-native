export const View = 'View'
export const Text = 'Text'
export const TextInput = 'TextInput'
export const Switch = 'Switch'
export const Pressable = 'Pressable'
export const Modal = 'Modal'
export const ScrollView = 'ScrollView'
export const StyleSheet = {
  create: <T extends Record<string, any>>(styles: T): T => styles,
  absoluteFill: { position: 'absolute', top: 0, right: 0, bottom: 0, left: 0 },
}
export const useColorScheme = () => 'light'
