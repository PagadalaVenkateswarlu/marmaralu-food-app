import { StyleSheet, Text, View } from 'react-native';

import { colors, spacing, typography } from '../../theme/tokens';
import { TextInputField } from './text-input';

export interface PickupValue {
  pickupDate: string;
  startTime: string;
  endTime: string;
}

export interface PickupSelectorProps {
  value: PickupValue;
  onChange: (value: PickupValue) => void;
  labels: {
    window: string;
    date: string;
    startTime: string;
    endTime: string;
    dateHelp: string;
    datePlaceholder: string;
    timePlaceholder: string;
  };
}

export function PickupSelector({ value, onChange, labels }: PickupSelectorProps) {
  const updateValue = (field: keyof PickupValue, fieldValue: string) => {
    onChange({ ...value, [field]: fieldValue });
  };

  return (
    <View style={styles.container}>
      <Text style={styles.heading}>{labels.window}</Text>
      <TextInputField
        label={labels.date}
        value={value.pickupDate}
        onChangeText={(date) => updateValue('pickupDate', date)}
        placeholder={labels.datePlaceholder}
        helperText={labels.dateHelp}
      />
      <View style={styles.timeRow}>
        <View style={styles.timeField}>
          <TextInputField
            label={labels.startTime}
            value={value.startTime}
            onChangeText={(startTime) => updateValue('startTime', startTime)}
            placeholder={labels.timePlaceholder}
          />
        </View>
        <View style={styles.timeField}>
          <TextInputField
            label={labels.endTime}
            value={value.endTime}
            onChangeText={(endTime) => updateValue('endTime', endTime)}
            placeholder={labels.timePlaceholder}
          />
        </View>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    gap: spacing.md,
  },
  heading: {
    color: colors.text,
    fontSize: typography.subheading,
    fontWeight: '700',
  },
  timeRow: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: spacing.md,
  },
  timeField: {
    flexGrow: 1,
    flexBasis: 160,
  },
});
