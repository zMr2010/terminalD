import js from '@eslint/js'
import globals from 'globals'
import react from 'eslint-plugin-react'
import reactHooks from 'eslint-plugin-react-hooks'
export default [
  {ignores:['old/**','art/**','dist/**','test-results/**','.local/**']},
  js.configs.recommended,
  {files:['**/*.{js,mjs,jsx}'],languageOptions:{ecmaVersion:'latest',sourceType:'module',
    parserOptions:{ecmaFeatures:{jsx:true}},globals:{...globals.node,...globals.browser}},
    plugins:{react,'react-hooks':reactHooks},
    rules:{'react/jsx-uses-vars':'error','react/jsx-uses-react':'error','react-hooks/rules-of-hooks':'error',
      'no-unused-vars':['error',{argsIgnorePattern:'^_',varsIgnorePattern:'^_'}]},
  },
]
