import {PropsWithChildren} from 'react'
import {ScrollViewProps,View,ViewProps} from 'react-native'
import {KeyboardProvider,KeyboardAwareScrollView,KeyboardAvoidingView} from 'react-native-keyboard-controller'

export function AppViewport({children}:PropsWithChildren){
 return <KeyboardProvider>{children}</KeyboardProvider>
}
export function KeyboardFrame({children,style,...props}:ViewProps){
 return <KeyboardAvoidingView automaticOffset behavior="padding" style={{flex:1}}><View style={[{flex:1},style]} {...props}>{children}</View></KeyboardAvoidingView>
}
export function FormScroll(props:ScrollViewProps){
 return <KeyboardAwareScrollView bottomOffset={24} extraKeyboardSpace={24} {...props}/>
}
export const scrollProps = {
 contentInsetAdjustmentBehavior:'never',
 automaticallyAdjustContentInsets:false,
 keyboardShouldPersistTaps:'handled',
 keyboardDismissMode:'on-drag',
 bounces:false,
} as const
