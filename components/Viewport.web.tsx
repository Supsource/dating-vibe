import {PropsWithChildren,useEffect,useState} from 'react'
import {ScrollView,View,ViewProps} from 'react-native'

// Mobile browsers can shrink the visual viewport without resizing the layout.
export function AppViewport({children}:PropsWithChildren){
 const [bounds,setBounds]=useState<{height:number;top:number}>()
 useEffect(()=>{
 const viewport=window.visualViewport
 if(!viewport)return
 function sync(){
 if(!viewport||viewport.scale!==1)return
 setBounds({height:viewport.height,top:viewport.offsetTop})
 requestAnimationFrame(()=>{
 const field=document.activeElement
 if(field?.matches('textarea,input'))field.scrollIntoView({block:'nearest'})
 })
 }
 sync()
 viewport.addEventListener('resize',sync)
 viewport.addEventListener('scroll',sync)
 return ()=>{viewport.removeEventListener('resize',sync);viewport.removeEventListener('scroll',sync)}
 },[])
 return <View style={bounds?{...bounds,overflow:'hidden'}:{flex:1}}>{children}</View>
}
export function KeyboardFrame({style,...props}:ViewProps){
 return <View style={[{flex:1},style]} {...props}/>
}
export const FormScroll=ScrollView
export const scrollProps={keyboardShouldPersistTaps:'handled'} as const
export const ModalViewport=AppViewport
