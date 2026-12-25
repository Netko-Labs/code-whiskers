import { TEST_ERROR_MESSAGE } from '../constants'
import type { GuideContext, GuideStep } from '../types'

const install = (code: string): GuideStep => ({ title: 'Install the SDK', code })
const report = (code: string): GuideStep => ({ title: 'Report a test error from the app', code })

export const pythonGuide = ({ dsn }: GuideContext): GuideStep[] => [
  install('pip install sentry-sdk'),
  {
    title: 'Start it before the app is imported',
    code: [
      'import logging',
      '',
      'import sentry_sdk',
      'from sentry_sdk.integrations.logging import LoggingIntegration',
      '',
      'sentry_sdk.init(',
      `    dsn="${dsn}",`,
      '    # Sends what the app logs as an error, which version 3 only does when asked.',
      '    integrations=[LoggingIntegration(event_level=logging.ERROR)],',
      ')',
    ].join('\n'),
  },
  report(`sentry_sdk.capture_exception(RuntimeError("${TEST_ERROR_MESSAGE}"))`),
]

export const goGuide = ({ dsn }: GuideContext): GuideStep[] => [
  install('go get github.com/getsentry/sentry-go'),
  {
    title: 'Start it first in `main()`',
    code: [
      'err := sentry.Init(sentry.ClientOptions{',
      `\tDsn: "${dsn}",`,
      '})',
      'if err != nil {',
      '\tlog.Fatalf("sentry.Init: %s", err)',
      '}',
      'defer sentry.Flush(2 * time.Second)',
    ].join('\n'),
  },
  report(`sentry.CaptureException(errors.New("${TEST_ERROR_MESSAGE}"))`),
]

export const rubyGuide = ({ dsn }: GuideContext): GuideStep[] => [
  install('bundle add sentry-ruby'),
  {
    title: 'Start it before the app loads',
    code: [
      "require 'sentry-ruby'",
      '',
      'Sentry.init do |config|',
      `  config.dsn = '${dsn}'`,
      'end',
    ].join('\n'),
  },
  report(`Sentry.capture_exception(RuntimeError.new('${TEST_ERROR_MESSAGE}'))`),
]

export const phpGuide = ({ dsn }: GuideContext): GuideStep[] => [
  install('composer require sentry/sentry'),
  {
    title: 'Start it right after the autoloader',
    code: [
      "require_once __DIR__ . '/vendor/autoload.php';",
      '',
      '\\Sentry\\init([',
      `    'dsn' => '${dsn}',`,
      ']);',
    ].join('\n'),
  },
  report(`\\Sentry\\captureException(new \\Exception('${TEST_ERROR_MESSAGE}'));`),
]

export const javaGuide = ({ dsn }: GuideContext): GuideStep[] => [
  { title: 'Add the SDK to `build.gradle`', code: "implementation 'io.sentry:sentry:8.69.1'" },
  {
    title: 'Start it first in `main()`',
    code: [
      'import io.sentry.Sentry;',
      '',
      'Sentry.init(options -> {',
      `  options.setDsn("${dsn}");`,
      '  // The package your own code is in: an issue names the place there.',
      '  options.addInAppInclude("com.example");',
      '});',
    ].join('\n'),
  },
  report(`Sentry.captureException(new Exception("${TEST_ERROR_MESSAGE}"));`),
]

export const dotnetGuide = ({ dsn }: GuideContext): GuideStep[] => [
  install('dotnet add package Sentry'),
  {
    title: 'Start it first in `Program.cs`',
    code: ['SentrySdk.Init(options =>', '{', `    options.Dsn = "${dsn}";`, '});'].join('\n'),
  },
  report(`SentrySdk.CaptureException(new Exception("${TEST_ERROR_MESSAGE}"));`),
]
