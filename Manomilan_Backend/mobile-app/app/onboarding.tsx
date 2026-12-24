import React, { useState } from 'react';
import { View } from 'react-native';
import { useTranslation } from 'react-i18next';
import { useSession } from '../src/core/session';
import { Button, Label, Logo, Screen } from '../src/ui';
const titles = ['Find Your Perfect Life Partner.', 'Discover Meaningful Connections.', 'Begin Your Beautiful Journey Together.'];
export default function Onboarding() { const [step, setStep] = useState(0); const { finishOnboarding } = useSession(); const { t } = useTranslation(); return <Screen><View style={{ paddingTop: 70, gap: 36 }}><Logo/><Label muted size={13}>AARYANS MANOMIL · TOGETHER, FOR LIFE</Label><Label size={40} bold>{t(titles[step])}</Label><Label muted>Thoughtful introductions. Shared values. A beautiful beginning.</Label><Label>{titles.map((_,i) => i === step ? '●' : '○').join('   ')}</Label><Button title={step === 2 ? 'Get started' : 'Next'} onPress={() => step === 2 ? void finishOnboarding() : setStep(step + 1)}/><Button secondary title="Skip" onPress={() => void finishOnboarding()}/><Button secondary title="Login" onPress={() => void finishOnboarding()}/></View></Screen>; }
