Pod::Spec.new do |s|
  s.name           = 'WebHost'
  s.version        = '1.0.0'
  s.summary        = 'Serveur HTTP local qui sert l’application web Pro Versets+ embarquée.'
  s.description    = s.summary
  s.license        = 'UNLICENSED'
  s.author         = 'Pro Versets+'
  s.homepage       = 'https://pro-versets-plus-chi.vercel.app'
  s.platforms      = { :ios => '16.4' }
  s.swift_version  = '5.9'
  s.source         = { git: '' }
  s.static_framework = true

  s.dependency 'ExpoModulesCore'

  s.source_files = '*.swift'
  # Le dossier www (copié par scripts/sync-web.mjs) est ajouté tel quel au paquet de l'application.
  s.resources = ['www']
  s.frameworks = 'Network'
  s.pod_target_xcconfig = {
    'DEFINES_MODULE' => 'YES',
    'SWIFT_COMPILATION_MODE' => 'wholemodule'
  }
end
