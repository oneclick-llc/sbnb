import React, {useCallback, useEffect, useRef} from "react";
import {Platform} from "react-native";
import {setStatusBarHidden, setStatusBarStyle, setSystemUIColor} from "./index";
// @ts-ignore
import NativeStatusBarManagerIOS from 'react-native/Libraries/Components/StatusBar/NativeStatusBarManagerIOS'


function createStackEntry(props: any): any {
  return {
    backgroundColor: props.backgroundColor,
    barStyle: props.barStyle,
    translucent: props.translucent,
    hidden: props.hidden,
    showHideTransition: props.showHideTransition,
  }
}

function mergePropsStack(
  propsStack: Array<any>,
  defaultValues: any,
): any {
  return propsStack.reduce(
    (prev, cur) => {
      for (const prop in cur) {
        // @ts-ignore
        if (cur[prop] != null) {
          // @ts-ignore
          prev[prop] = cur[prop];
        }
      }
      return prev;
    },
    {...defaultValues},
  );
}

export interface StatusBarProps {
  backgroundColor?: string;
  translucent?: boolean;
  barStyle?: ('default' | 'light-content' | 'dark-content'),
  changeOnFocus?: boolean
  // Upstream typed and stacked `hidden` but never applied it on either
  // platform; the patch wires it to RCTStatusBarManager on iOS and the window
  // insets controller on Android.
  hidden?: boolean
  // iOS only — Android's insets controller runs the system's own animation.
  showHideTransition?: StatusBarShowHideTransition
}

export type StatusBarShowHideTransition = 'fade' | 'slide' | 'none'

const _propsStack: Array<any> = []

let _updateImmediate: any | undefined
let _currentValues: {
  backgroundColor?: string;
  hidden: boolean;
  showHideTransition: StatusBarShowHideTransition;
  translucent: boolean;
  barStyle:('default' | 'light-content' | 'dark-content')
} | null = null

let _defaultProps: any = {
  backgroundColor: 'black',
  barStyle: 'default',
  translucent: false,
  hidden: false,
  showHideTransition: 'none',
}

function pushStackEntry(props: any): any {
  const entry = createStackEntry(props)
  _propsStack.push(entry)
  _updatePropsStack()
  return entry
}

function popStackEntry(entry: any) {
  const index = _propsStack.indexOf(entry)
  if (index !== -1) _propsStack.splice(index, 1)
  _updatePropsStack()
}

function replaceStackEntry(entry: any, props: any): any {
  const newEntry = createStackEntry(props)
  const index = _propsStack.indexOf(entry)
  if (index !== -1) _propsStack[index] = newEntry

  _updatePropsStack()
  return newEntry
}

function _updatePropsStack() {
  // Send the update to the native module only once at the end of the frame.
  clearImmediate(_updateImmediate)
  _updateImmediate = setImmediate(() => {
    const oldProps = _currentValues
    const mergedProps = mergePropsStack(_propsStack, _defaultProps)



    // Only a CHANGE is sent, and the first pass sends only a hide, so a tree
    // that never asks for `hidden` makes no visibility call at all and never
    // overrides another owner of the bar.
    const isHiddenChanged = oldProps
      ? oldProps.hidden !== mergedProps.hidden
      : mergedProps.hidden

    // Update the props that have changed using the merged values from the props stack.
    if (Platform.OS === 'ios') {
      if (isHiddenChanged) {
        NativeStatusBarManagerIOS.setHidden(
          mergedProps.hidden,
          mergedProps.showHideTransition,
        );
      }
      if (!oldProps || oldProps.barStyle !== mergedProps.barStyle) {
        NativeStatusBarManagerIOS.setStyle(mergedProps.barStyle, false,);
      }
    } else if (Platform.OS === 'android') {
      if (
        mergedProps.backgroundColor != null &&
        (!oldProps || oldProps.backgroundColor !== mergedProps.backgroundColor)
      ) {
        setSystemUIColor(mergedProps.backgroundColor)
      }
      const isDark = mergedProps.barStyle === 'dark-content'
      if (!oldProps || (oldProps.barStyle === 'dark-content') !== isDark) {
        setStatusBarStyle(isDark)
      }
      if (isHiddenChanged) {
        setStatusBarHidden(mergedProps.hidden)
      }
    }
    // Update the current prop values.
    _currentValues = mergedProps
  })
}


export function StatusBar(props: StatusBarProps) {
  const _stackEntry = useRef<any>()
  const latestPropsRef = useRef(props)
  latestPropsRef.current = props

  try {
    if (props.changeOnFocus) {
      require('@react-navigation/native').useFocusEffect(useCallback(() => {
        _stackEntry.current = pushStackEntry(latestPropsRef.current)
        return () => {
          popStackEntry(_stackEntry.current)
          _stackEntry.current = undefined
        }
      }, []))
    }
  } catch (e) {
  }

  useEffect(() => {
    if (props.changeOnFocus) return
    _stackEntry.current = pushStackEntry(latestPropsRef.current)
    return () => {
      popStackEntry(_stackEntry.current)
      _stackEntry.current = undefined
    }
  }, [])

  useEffect(() => {
    if (!_stackEntry.current) return
    _stackEntry.current = replaceStackEntry(_stackEntry.current, props)
  }, [
    props.backgroundColor,
    props.barStyle,
    props.hidden,
    props.showHideTransition,
  ])

  return null
}