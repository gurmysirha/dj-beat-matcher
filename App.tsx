import { StatusBar } from 'expo-status-bar';
import { StyleSheet, View } from 'react-native';
import { SafeAreaProvider } from 'react-native-safe-area-context';
import { FiltersScreen } from './src/screens/FiltersScreen';
import { ResultsScreen } from './src/screens/ResultsScreen';
import { AppProvider, useApp } from './src/store/AppStore';
import { colors } from './src/theme';

function Root() {
  const { view } = useApp();
  return view === 'results' ? <ResultsScreen /> : <FiltersScreen />;
}

export default function App() {
  return (
    <SafeAreaProvider>
      <StatusBar style="light" />
      <View style={styles.root}>
        <AppProvider>
          <Root />
        </AppProvider>
      </View>
    </SafeAreaProvider>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1, backgroundColor: colors.bg },
});
