import { useState, useCallback } from 'react';
import TemplatePicker from './components/TemplatePicker';
import Editor from './components/Editor';

const EMPTY_ITEM = {
  file: null,
  url: null,
  type: null,
  fit: 'cover',
  scale: 1,
  offsetX: 0,
  offsetY: 0,
  orientation: 1,
  image: null,
  video: null,
  duration: 0,
  videoWidth: 0,
  videoHeight: 0,
};

// Untuk kotak video (kolase 2): struktur dengan array klip
const EMPTY_VIDEO_BOX = {
  id: Date.now(),
  type: 'video',
  clips: [],
};

export default function App() {
  const [step, setStep] = useState('template'); // 'template' | 'editor'
  const [template, setTemplate] = useState(null);
  const [title, setTitle] = useState('');
  const [date, setDate] = useState('');
  const [media, setMedia] = useState([]);
  const [activeBox, setActiveBox] = useState(null);
  const [isProcessing, setIsProcessing] = useState(false);
  const [progress, setProgress] = useState(0);
  const [error, setError] = useState(null);
  const [resultUrl, setResultUrl] = useState(null);
  const [resultType, setResultType] = useState(null);
  const [resultBlob, setResultBlob] = useState(null);
  const [resultFileName, setResultFileName] = useState(null);
  const [downloadFormat, setDownloadFormat] = useState('jpg');
  const [audioOption, setAudioOption] = useState('top');
  const [videoDuration, setVideoDuration] = useState(15);

  const newMediaList = useCallback((count, isVideo = false) => {
    if (isVideo) {
      return Array.from({ length: count }, (_, i) => ({
        ...EMPTY_VIDEO_BOX,
        id: Date.now() + 1000 + i,
      }));
    }
    return Array.from({ length: count }, (_, i) => ({
      id: Date.now() + 1000 + i,
      ...EMPTY_ITEM,
    }));
  }, []);

  const selectTemplate = useCallback((tpl) => {
    setTemplate(tpl);
    setTitle('');
    setDate('');
    setMedia(newMediaList(tpl.mediaCount, tpl.type === 'video'));
    setActiveBox(null);
    setResultUrl(null);
    setResultBlob(null);
    setResultType(null);
    setResultFileName(null);
    setError(null);
    setProgress(0);
    setIsProcessing(false);
    setVideoDuration(15);
    setStep('editor');
  }, [newMediaList]);

  const goBack = useCallback(() => {
    setStep('template');
    setTemplate(null);
    setTitle('');
    setDate('');
    setMedia([]);
    setActiveBox(null);
    setResultUrl(null);
    setResultBlob(null);
    setResultType(null);
    setResultFileName(null);
    setError(null);
    setProgress(0);
    setIsProcessing(false);
    setVideoDuration(15);
  }, []);

  if (step === 'template') {
    return <TemplatePicker onSelect={selectTemplate} />;
  }

  return (
    <Editor
      template={template}
      title={title}
      onTitleChange={setTitle}
      date={date}
      onDateChange={setDate}
      media={media}
      setMedia={setMedia}
      activeBox={activeBox}
      setActiveBox={setActiveBox}
      isProcessing={isProcessing}
      progress={progress}
      error={error}
      resultUrl={resultUrl}
      resultType={resultType}
      resultBlob={resultBlob}
      resultFileName={resultFileName}
      setResultUrl={setResultUrl}
      setResultType={setResultType}
      setResultBlob={setResultBlob}
      setResultFileName={setResultFileName}
      setIsProcessing={setIsProcessing}
      setProgress={setProgress}
      setError={setError}
      downloadFormat={downloadFormat}
      setDownloadFormat={setDownloadFormat}
      audioOption={audioOption}
      setAudioOption={setAudioOption}
      videoDuration={videoDuration}
      setVideoDuration={setVideoDuration}
      onBack={goBack}
    />
  );
}
