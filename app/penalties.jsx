import { useState, useCallback } from 'react'
import { View, Text, ScrollView, StyleSheet, TouchableOpacity, RefreshControl, ActivityIndicator, Modal } from 'react-native'
import { SafeAreaView } from 'react-native-safe-area-context'
import { useRouter, useLocalSearchParams, useFocusEffect } from 'expo-router'
import { useTheme } from '../src/context/ThemeContext'
import { useLang } from '../src/context/LanguageContext'
import api from '../src/services/api'
import { back } from '../src/utils/rtl'
import { ordinalText, daysText } from '../src/utils/penalties'

// "My penalties": penalties HR approved under the company's penalty
// regulation. The employee reads each one and confirms receipt.
const ACTIONS = {
  warning:            ['Written warning', 'إنذار كتابي'],
  deduct_days:        ['Deduction from wage', 'خصم من الأجر'],
  deduct_amount:      ['Deduction from wage', 'خصم من الأجر'],
  leave_deduction:    ['Deduction from leave balance', 'خصم من رصيد الإجازات'],
  suspension:         ['Suspension with half pay', 'إيقاف مع صرف نصف الأجر'],
  dismissal_referral: ['Referral for dismissal', 'الإحالة للفصل'],
}
const NAVY = '#132940', TEAL = '#16A8B0', CORAL = '#FF6955'

export default function PenaltiesScreen() {
  const { colors } = useTheme()
  const router = useRouter()
  const params = useLocalSearchParams()
  const { tr, ar, date, money } = useLang()
  const [rows, setRows] = useState([])
  const [loading, setLoading] = useState(true)
  const [refreshing, setRefreshing] = useState(false)
  const [open, setOpen] = useState(null)
  const [busy, setBusy] = useState(false)
  const [msg, setMsg] = useState('')

  const load = useCallback(async () => {
    try {
      const r = await api.get('/penalties/cases', { params: { mine: 'true' } })
      const list = r.data.data || []
      setRows(list)
      if (params?.id) { const hit = list.find(x => x.id === params.id); if (hit) setOpen(hit) }
    } catch { /* list stays empty; pull to refresh */ }
    finally { setLoading(false); setRefreshing(false) }
  }, [params?.id])
  useFocusEffect(useCallback(() => { load() }, [load]))

  const acknowledge = async () => {
    setBusy(true); setMsg('')
    try {
      const r = await api.post(`/penalties/cases/${open.id}/acknowledge`)
      setOpen(o => ({ ...o, acknowledged_at: r.data.data.acknowledged_at }))
      setRows(list => list.map(x => (x.id === open.id ? { ...x, acknowledged_at: r.data.data.acknowledged_at } : x)))
      setMsg(tr('Receipt confirmed.', 'تم تأكيد الاستلام.', 'تمام، اتأكد الاستلام.'))
    } catch (e) {
      setMsg((ar && e?.response?.data?.message_ar) || e?.response?.data?.message || tr('Could not confirm. Try again.', 'تعذّر التأكيد. حاول مرة أخرى.'))
    } finally { setBusy(false) }
  }

  const impact = c => (c.amount != null ? money(c.amount) : c.days ? daysText(c.days, ar) : '')
  const act = c => (ACTIONS[c.action] ? (ar ? ACTIONS[c.action][1] : ACTIONS[c.action][0]) : c.action)
  const unack = rows.filter(r => !r.acknowledged_at).length

  if (loading) return (
    <SafeAreaView style={[s.safe, { backgroundColor: colors.bg }]} edges={['top']}>
      <View style={s.center}><ActivityIndicator color={TEAL} size="large" /></View>
    </SafeAreaView>
  )

  return (
    <SafeAreaView style={[s.safe, { backgroundColor: colors.bg }]} edges={['top']}>
      <View style={[s.nav, { backgroundColor: colors.card, borderBottomColor: colors.border }]}>
        <TouchableOpacity onPress={() => router.back()} style={s.back} accessibilityRole="button" accessibilityLabel={tr('Back', 'رجوع')}>
          <Text style={[s.backText, { color: colors.text }]}>{back}</Text>
        </TouchableOpacity>
        <Text style={[s.navTitle, { color: colors.text }]}>{tr('My penalties', 'جزاءاتي')}</Text>
        <View style={{ width: 40 }} />
      </View>
      <ScrollView contentContainerStyle={s.body} refreshControl={<RefreshControl refreshing={refreshing} onRefresh={() => { setRefreshing(true); load() }} />}>
        {rows.length > 0 && unack > 0 && (
          <View style={[s.banner, { backgroundColor: '#FFEDEA' }]}>
            <Text style={[s.bannerText, { color: '#9E3322' }]}>
              {tr(`${unack} penalty notice(s) waiting for you to confirm receipt.`, `يوجد ${unack} إخطار جزاء بانتظار تأكيد استلامك.`)}
            </Text>
          </View>
        )}
        {rows.length === 0 ? (
          <View style={s.empty}>
            <Text style={[s.emptyTitle, { color: colors.text }]}>{tr('No penalties', 'لا توجد جزاءات', 'مفيش جزاءات')}</Text>
            <Text style={[s.sub, { color: colors.sub, textAlign: 'center' }]}>{tr('Penalties appear here only after HR approves them.', 'تظهر الجزاءات هنا فقط بعد اعتمادها من الموارد البشرية.')}</Text>
          </View>
        ) : rows.map(c => (
          <TouchableOpacity key={c.id} style={[s.card, { backgroundColor: colors.card, borderColor: colors.border }]} onPress={() => { setMsg(''); setOpen(c) }} accessibilityRole="button">
            <View style={s.row}>
              <View style={[s.code, { borderColor: c.category_color || TEAL }]}><Text style={[s.codeText, { color: colors.text }]}>{c.type_code}</Text></View>
              <Text style={[s.date, { color: colors.sub }]}>{date(c.incident_date)}</Text>
            </View>
            <Text style={[s.title, { color: colors.text }]}>{ar ? c.type_name_ar || c.type_name : c.type_name}</Text>
            <Text style={[s.sub, { color: colors.sub }]}>{ordinalText(c.occurrence, ar)} — {act(c)}{impact(c) ? ` — ${impact(c)}` : ''}</Text>
            {!c.acknowledged_at && <Text style={s.pending}>{tr('Tap to read and confirm receipt', 'اضغط للاطلاع وتأكيد الاستلام')}</Text>}
          </TouchableOpacity>
        ))}
      </ScrollView>

      <Modal visible={!!open} animationType="slide" onRequestClose={() => setOpen(null)} presentationStyle="pageSheet">
        {open && (
          <SafeAreaView style={[s.safe, { backgroundColor: colors.bg }]}>
            <View style={[s.nav, { backgroundColor: colors.card, borderBottomColor: colors.border }]}>
              <TouchableOpacity onPress={() => setOpen(null)} style={s.back} accessibilityRole="button" accessibilityLabel={tr('Close', 'إغلاق')}>
                <Text style={[s.backText, { color: colors.text }]}>✕</Text>
              </TouchableOpacity>
              <Text style={[s.navTitle, { color: colors.text }]}>{open.type_code}</Text>
              <View style={{ width: 40 }} />
            </View>
            <ScrollView contentContainerStyle={s.body}>
              <Text style={[s.big, { color: colors.text }]}>{ordinalText(open.occurrence, ar)}</Text>
              <Text style={[s.title, { color: colors.text }]}>{ar ? open.type_name_ar || open.type_name : open.type_name}</Text>
              <View style={[s.facts, { backgroundColor: colors.card, borderColor: colors.border }]}>
                <Fact label={tr('Date of violation', 'تاريخ المخالفة')} value={date(open.incident_date)} colors={colors} />
                <Fact label={tr('Penalty', 'الجزاء')} value={act(open)} colors={colors} />
                {impact(open) ? <Fact label={tr('Impact', 'الأثر')} value={impact(open)} colors={colors} /> : null}
                {open.deduction_date ? <Fact label={tr('Payroll month', 'شهر الرواتب')} value={tr(`Period starting ${date(open.deduction_date)}`, `الفترة التي تبدأ ${date(open.deduction_date)}`)} colors={colors} /> : null}
                {open.description ? <Fact label={tr('What happened', 'الوقائع')} value={open.description} colors={colors} /> : null}
                {open.notified_on ? <Fact label={tr('Investigation', 'التحقيق')} value={date(open.notified_on)} colors={colors} /> : null}
              </View>
              <Ladder steps={open.snapshot?.ladder || []} current={open.occurrence} ar={ar} colors={colors} />
              {msg ? <Text style={[s.sub, { color: colors.text, marginTop: 12 }]}>{msg}</Text> : null}
              {open.acknowledged_at ? (
                <Text style={[s.sub, { color: TEAL, marginTop: 16 }]}>{tr(`You confirmed receipt on ${date(open.acknowledged_at)}.`, `أكدت الاستلام في ${date(open.acknowledged_at)}.`)}</Text>
              ) : (
                <TouchableOpacity style={[s.btn, busy && { opacity: 0.6 }]} onPress={acknowledge} disabled={busy} accessibilityRole="button">
                  <Text style={s.btnText}>{busy ? '…' : tr('I received this notice', 'استلمت هذا الإخطار', 'استلمت الإخطار')}</Text>
                </TouchableOpacity>
              )}
              <Text style={[s.note, { color: colors.sub }]}>{tr('Confirming receipt does not mean you agree. Talk to HR if you want to object.', 'تأكيد الاستلام لا يعني الموافقة. تواصل مع الموارد البشرية إذا أردت الاعتراض.')}</Text>
            </ScrollView>
          </SafeAreaView>
        )}
      </Modal>
    </SafeAreaView>
  )
}

function Fact({ label, value, colors }) {
  return (
    <View style={s.fact}>
      <Text style={[s.factL, { color: colors.sub }]}>{label}</Text>
      <Text style={[s.factV, { color: colors.text }]}>{value}</Text>
    </View>
  )
}

// The regulation's ladder for this violation, with the applied step in coral.
function Ladder({ steps, current, ar, colors }) {
  if (!steps.length) return null
  const last = Number(steps[steps.length - 1].occurrence)
  const now = current > last ? last : current
  return (
    <View style={{ marginTop: 18 }} accessibilityLabel={ar ? 'درجات اللائحة' : 'Regulation ladder'}>
      <Text style={[s.factL, { color: colors.sub, marginBottom: 8 }]}>{ar ? 'درجات اللائحة لهذه المخالفة' : 'The regulation for this violation'}</Text>
      {steps.map(st => {
        const n = Number(st.occurrence)
        const color = n < now ? TEAL : n === now ? CORAL : '#C9D1DA'
        const label = ACTIONS[st.action] ? (ar ? ACTIONS[st.action][1] : ACTIONS[st.action][0]) : st.action
        const extra = ['deduct_days', 'suspension', 'leave_deduction'].includes(st.action) && st.value ? ` — ${daysText(st.value, ar)}` : ''
        return (
          <View key={n} style={s.rung}>
            <View style={[s.dot, { borderColor: color, backgroundColor: n === now ? CORAL : colors.card }]}>
              <Text style={[s.dotText, { color: n === now ? '#fff' : color === '#C9D1DA' ? colors.sub : NAVY }]}>{n}</Text>
            </View>
            <Text style={[s.rungText, { color: n > now ? colors.sub : colors.text, fontWeight: n === now ? '700' : '400' }]}>{label}{extra}</Text>
          </View>
        )
      })}
    </View>
  )
}

const s = StyleSheet.create({
  safe: { flex: 1 },
  center: { flex: 1, alignItems: 'center', justifyContent: 'center' },
  nav: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', paddingHorizontal: 12, paddingVertical: 10, borderBottomWidth: 1 },
  back: { width: 40, height: 36, alignItems: 'center', justifyContent: 'center' },
  backText: { fontSize: 22 },
  navTitle: { fontSize: 17, fontWeight: '700' },
  body: { padding: 16, paddingBottom: 40 },
  banner: { borderRadius: 12, padding: 12, marginBottom: 12 },
  bannerText: { fontSize: 13, fontWeight: '600', textAlign: 'auto' },
  empty: { alignItems: 'center', paddingVertical: 60, gap: 8 },
  emptyTitle: { fontSize: 17, fontWeight: '700' },
  card: { borderRadius: 14, borderWidth: 1, padding: 14, marginBottom: 10 },
  row: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', marginBottom: 6 },
  code: { borderStartWidth: 4, paddingHorizontal: 8, paddingVertical: 2, borderRadius: 6, backgroundColor: '#F5F4F0' },
  codeText: { fontWeight: '700', fontSize: 12 },
  date: { fontSize: 12 },
  title: { fontSize: 15, fontWeight: '600', lineHeight: 22, textAlign: 'auto' },
  sub: { fontSize: 13, lineHeight: 19, marginTop: 4, textAlign: 'auto' },
  pending: { fontSize: 12, color: '#9E3322', fontWeight: '600', marginTop: 8 },
  big: { fontSize: 26, fontWeight: '700', marginBottom: 4 },
  facts: { borderRadius: 14, borderWidth: 1, padding: 12, marginTop: 14 },
  fact: { paddingVertical: 6 },
  factL: { fontSize: 12 },
  factV: { fontSize: 14, marginTop: 2, lineHeight: 20, textAlign: 'auto' },
  rung: { flexDirection: 'row', alignItems: 'center', gap: 10, paddingVertical: 5 },
  dot: { width: 26, height: 26, borderRadius: 13, borderWidth: 2, alignItems: 'center', justifyContent: 'center' },
  dotText: { fontSize: 12, fontWeight: '700' },
  rungText: { fontSize: 14, flexShrink: 1 },
  btn: { backgroundColor: NAVY, borderRadius: 14, padding: 15, alignItems: 'center', marginTop: 20 },
  btnText: { color: '#fff', fontWeight: '700', fontSize: 15 },
  note: { fontSize: 12, lineHeight: 18, marginTop: 10, textAlign: 'auto' },
})
