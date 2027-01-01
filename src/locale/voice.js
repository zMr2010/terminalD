export default {
  dictate:['语音输入','Dictate'], micConfirm:['开始录音','Start recording'], micStop:['停止并转写','Stop & transcribe'],
  voiceHelp:['只在你按下录音后使用麦克风，最长 20 秒。本机转成文字，不保存录音。文字填回输入框，编辑后再发送。','Record for up to 20 seconds. Audio stays on this computer and is discarded after transcription. Edit the text before sending.'],
  microphone:['等待麦克风授权…','Waiting for microphone access…'], recording:['正在录音 · {{n}} 秒','Recording · {{n}}s'], dictating:['在本机转写中…','Transcribing locally…'],
  addText:['填入文字','Use transcript'],speechResult:['核对听写内容','Review transcript'],limitedText:['输入框只够再放 {{n}} 个字符，请先缩短文字。','Only {{n}} characters left. Shorten the transcript first.'],
  noMic:['浏览器不支持录音，请用键盘输入。','This browser cannot record here. Use the keyboard.'],
  micAccess:['没有获得麦克风权限。你可以重试，也可直接打字。','Microphone permission was not granted. Retry or type your message.'],
  noAudio:['没有听清，请再说一次或改用打字。','No clear speech detected. Try again or type your message.'],
  error_speechUnavailable:['未启用本机听写。可以继续打字或使用系统听写。','Local transcription is not installed. You can type or use system dictation.'],
  error_speechBusy:['本机正在处理另一段语音，请稍后重试。','Another recording is being transcribed. Try again shortly.'],
  error_speechTimeout:['听写超时。请缩短录音或改用文字。','Transcription timed out. Try a shorter recording or type.'],
  error_speechFailed:['未能转写录音，请重试或改用文字。','Could not transcribe. Try again or type instead.'],
  error_tooLarge:['内容过长，请缩短后再试。','Too long. Shorten before retrying.'],
}
