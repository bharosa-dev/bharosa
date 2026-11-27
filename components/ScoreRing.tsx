import React from 'react';
import { View, Text, StyleSheet } from 'react-native';

let Svg: any = null;
let Circle: any = null;
try {
  const mod = require('react-native-svg');
  Svg = mod.default;
  Circle = mod.Circle;
} catch {
  Svg = null;
}

type Props = {
  score: number;
  size?: number;
  ok?: number;
  soon?: number;
  expired?: number;
};

export default function ScoreRing({
  score,
  size = 120,
  ok = 0.7,
  soon = 0.2,
  expired = 0.1,
}: Props) {
  const scoreColor =
    score >= 90 ? '#1e8e3e' : score >= 75 ? '#c9a227' : score >= 50 ? '#e6a700' : '#C0392B';

  if (!Svg || !Circle) {
    return (
      <View style={{ width: size, height: size, borderRadius: size / 2, borderWidth: 10, borderColor: scoreColor, alignItems: 'center', justifyContent: 'center', backgroundColor: 'rgba(255,255,255,0.06)' }}>
        <Text style={[styles.score, { color: scoreColor }]}>{Math.round(score)}</Text>
        <Text style={styles.of}>/100</Text>
      </View>
    );
  }

  const stroke = 12;
  const r = (size - stroke) / 2;
  const c = 2 * Math.PI * r;
  const total = Math.max(0.001, ok + soon + expired);
  const okLen = (ok / total) * c;
  const soonLen = (soon / total) * c;
  const expLen = (expired / total) * c;
  const cx = size / 2;
  const cy = size / 2;
  let offset = 0;
  const arcs = [
    { len: okLen, color: '#1e8e3e', offset },
  ];
  offset += okLen;
  arcs.push({ len: soonLen, color: '#e6a700', offset });
  offset += soonLen;
  arcs.push({ len: expLen, color: '#C0392B', offset });

  return (
    <View style={{ width: size, height: size, alignItems: 'center', justifyContent: 'center' }}>
      <Svg width={size} height={size} style={{ position: 'absolute' }}>
        <Circle cx={cx} cy={cy} r={r} stroke="rgba(255,255,255,0.12)" strokeWidth={stroke} fill="none" />
        {arcs.map((a, i) =>
          a.len > 0.5 ? (
            <Circle
              key={i}
              cx={cx}
              cy={cy}
              r={r}
              stroke={a.color}
              strokeWidth={stroke}
              fill="none"
              strokeDasharray={`${a.len} ${c - a.len}`}
              strokeDashoffset={c * 0.25 - a.offset}
              strokeLinecap="round"
            />
          ) : null
        )}
      </Svg>
      <Text style={[styles.score, { color: scoreColor }]}>{Math.round(score)}</Text>
      <Text style={styles.of}>/100</Text>
    </View>
  );
}

const styles = StyleSheet.create({
  score: { fontSize: 32, fontWeight: '900', marginTop: 4 },
  of: { color: 'rgba(255,255,255,0.6)', fontSize: 11, marginTop: -2 },
});
