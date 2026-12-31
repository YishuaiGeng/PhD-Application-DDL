import { RiDownloadLine, RiWechatLine } from '@remixicon/react';
import { Button, ButtonLink } from '@/components/base/buttons/button';
import { Modal, ModalBody, ModalHeader, ModalTrigger } from '@/components/base/modal/modal';
import { coaching, coachingCopy, coachingTitle } from '@/data/site';
import { withBase } from '@/lib/url';
import { cx } from '@/utils/cx';

const qr = withBase('/contact/wechat-qr.png');

const { served } = coaching;
const count = served && `${served.students.toLocaleString('zh-CN')}${served.lowerBound ? '+' : ''}`;
const description = served ? `${served.scope}已服务 ${count} 名学生` : coachingTitle;

/** 独立辅导页和弹窗使用同一张微信二维码。 */
export function ConsultationContent({ topic }: { topic?: string }) {
  return (
    <div className="flex w-full flex-col items-center gap-3 text-center sm:gap-4">
      <div className="flex flex-col gap-1">
        <p className="text-title-3-semibold text-text-primary">{coachingTitle}</p>
        <p className="text-body-2-regular text-balance text-text-secondary">
          {topic ? <>可以聊聊「{topic}」该怎么准备。</> : (
            <><span className="inline-block">选校定位、联系导师、</span><span className="inline-block">打磨研究计划、准备面试</span></>
          )}
        </p>
        {served && <p className="text-body-2-medium text-link">{description}</p>}
      </div>
      <img src={qr} alt="申博助理的个人微信二维码" width={216} height={216}
        className="size-54 max-w-full rounded-2xl border border-border-button-default object-contain" />
      <div className="flex flex-col gap-1">
        <p className="text-headline-semibold text-text-primary">扫码添加申博助理</p>
        {!topic && <p className="text-body-2-regular text-balance text-text-secondary">还没选好学校？可以先聊聊研究方向。</p>}
        <p className="text-caption-1-regular text-balance text-text-secondary">个人微信 · 长按识别或保存后从相册扫码</p>
      </div>
      <ButtonLink href={qr} download="申博助理-微信二维码.png" leadingIcon={RiDownloadLine} className="w-54 max-w-full">保存二维码</ButtonLink>
      <p className="w-full border-t border-separator-border pt-3 text-caption-1-regular text-balance text-text-secondary sm:pt-4">
        数智升学团队提供专业辅导，不影响本站招生信息和排序。
      </p>
    </div>
  );
}

export function ConsultationButton({ topic }: { topic?: string }) {
  return (
    <ModalTrigger>
      {topic ? (
        <Button variant="secondary" leadingIcon={RiWechatLine} className="flex-1 sm:flex-none">预约辅导</Button>
      ) : (
        <Button
          aria-label="预约辅导"
          aria-description={description}
          leadingIcon={RiWechatLine}
          className={cx(
            'h-8 rounded-full px-1.5 text-body-2-medium max-sm:[&>svg]:hidden sm:px-2 sm:text-body-medium',
            'xl:fixed xl:end-2 xl:top-1/2 xl:size-15.5 xl:-translate-y-1/2 xl:flex-col xl:gap-0 xl:overflow-visible xl:p-0 xl:pb-1 min-[84rem]:pb-3',
            'xl:shadow-md xl:ring-2 xl:ring-accent-400/20 xl:hover:shadow-lg xl:hover:ring-accent-400/35',
            'xl:max-[89rem]:[&>svg]:hidden min-[89rem]:[&>svg]:size-4',
            'min-[84rem]:end-2.5 min-[84rem]:size-20 min-[89rem]:end-3 min-[89rem]:size-24 2xl:end-6 2xl:size-26 min-[100rem]:end-10',
          )}
        >
          <span aria-hidden="true" className="hidden flex-col items-center xl:flex">
            <span className="text-caption-2-medium min-[84rem]:text-caption-1-medium min-[89rem]:text-body-2-medium">
              {served ? (served.scope === '申博辅导' ? '已辅导学生' : '平台已服务') : coachingCopy.format}
            </span>
            <span className={cx('text-body-2-semibold tabular-nums', count && count.length > 6
              ? 'xl:max-[84rem]:text-caption-2-bold min-[84rem]:text-body-semibold min-[89rem]:text-title-3-semibold'
              : 'min-[84rem]:text-headline-semibold min-[89rem]:text-title-3-semibold 2xl:text-title-2-semibold')}>
              {count ?? coachingCopy.tagline}{served && <span className="text-caption-1-medium"> 人</span>}
            </span>
          </span>
          <span className="xl:absolute xl:-bottom-2.5 xl:rounded-full xl:border xl:border-accent-400/30 xl:bg-background-primary-default xl:px-1 xl:py-0.5 xl:text-caption-1-semibold xl:text-link xl:shadow-sm min-[84rem]:px-2 min-[84rem]:py-1 min-[84rem]:text-body-medium">
            预约辅导
          </span>
        </Button>
      )}
      <Modal size="sm">
        <ModalHeader title="预约辅导" closeLabel="关闭" />
        <ModalBody><ConsultationContent topic={topic} /></ModalBody>
      </Modal>
    </ModalTrigger>
  );
}
