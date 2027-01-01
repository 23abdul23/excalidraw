import { Component } from "react";
import { Pressable, ScrollView, StyleSheet, Text, View } from "react-native";

import {
  dismissError,
  getErrorMessage,
  reportError,
  setErrorListener,
} from "./errors";

import type { ErrorInfo, ReactNode } from "react";

/** Shows its children, and any error over them, to be sent as a photo. */
export class ErrorScreen extends Component<{ children?: ReactNode }> {
  state = { isBroken: false };

  static getDerivedStateFromError = () => ({ isBroken: true });

  componentDidMount() {
    setErrorListener(() => this.forceUpdate());
  }

  componentDidCatch(error: unknown, { componentStack }: ErrorInfo) {
    reportError(error);
    console.error(componentStack);
  }

  render() {
    const message = getErrorMessage();
    const children = this.state.isBroken ? null : this.props.children;
    return (
      <View style={styles.fill}>
        {children}
        {message !== null && (
          <View style={styles.error}>
            <Text style={styles.title}>
              Something went wrong. Please send a photo of this.
            </Text>
            <ScrollView>
              <Text style={styles.text}>{message}</Text>
            </ScrollView>
            {children && (
              <Pressable
                accessibilityRole="button"
                onPress={dismissError}
                style={styles.button}
              >
                <Text style={styles.text}>Close</Text>
              </Pressable>
            )}
          </View>
        )}
      </View>
    );
  }
}

const styles = StyleSheet.create({
  fill: { flex: 1 },
  error: {
    position: "absolute",
    top: 48,
    width: "95%",
    maxWidth: 720,
    alignSelf: "center",
    maxHeight: "60%",
    padding: 16,
    gap: 8,
    borderRadius: 16,
    borderWidth: 1,
    borderColor: "#e03131",
    backgroundColor: "#ffffff",
  },
  title: { fontSize: 18, fontWeight: "bold", color: "#1e1e1e" },
  text: { fontSize: 16, color: "#1e1e1e" },
  button: {
    minHeight: 48,
    justifyContent: "center",
    alignItems: "center",
    borderRadius: 8,
    backgroundColor: "#e0dfff",
  },
});
