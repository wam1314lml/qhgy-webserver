<template>
  <a-modal
    :open="isOpen"
    :title="'添加游戏账号'"
    :footer="null"
    :width="700"
    :mask-closable="false"
    centered
    @cancel="handleClose"
    class="add-account-modal-antd"
  >
    <div class="modal-content">
      <!-- 步骤指示器 -->
      <a-steps :current="currentStepIndex" class="custom-steps" size="small">
        <a-step v-for="step in steps" :key="step.key" :title="step.title" />
      </a-steps>

      <!-- 步骤内容 -->
      <div class="step-content">
        <!-- 选择渠道 -->
        <div v-if="currentStep === 'channel'" class="step-panel">
          <h4>选择游戏渠道</h4>
          <a-radio-group v-model:value="selectedChannel" class="channel-options">
            <!-- 果园账号密码、手机验证码、支付宝、抖音及微信渠道。 -->
            <a-radio :value="0" class="channel-option">
              <div class="channel-content">
                <div class="channel-icon-wrapper channel-icon-app">
                  <span class="account-password-text">账号密码</span>
                </div>
              </div>
            </a-radio>
            <a-radio :value="4" class="channel-option">
              <div class="channel-content">
                <div class="channel-icon-wrapper channel-icon-mobile">
                  <span class="account-password-text">手机验证码</span>
                </div>
              </div>
            </a-radio>
            <a-radio :value="1" class="channel-option">
              <div class="channel-content">
                <div class="channel-icon-wrapper">
                  <img src="/icons/alipay.svg" alt="支付宝" class="channel-icon" />
                </div>
              </div>
            </a-radio>
            <a-radio :value="2" class="channel-option">
              <div class="channel-content">
                <div class="channel-icon-wrapper channel-icon-douyin">
                  <img src="/icons/douyin.svg" alt="抖音" class="channel-icon" />
                  <span class="official-badge">官方</span>
                </div>
              </div>
            </a-radio>
            <a-radio :value="3" class="channel-option">
              <div class="channel-content">
                <div class="channel-icon-wrapper">
                  <img src="/icons/wechat.svg" alt="微信" class="channel-icon" />
                </div>
              </div>
            </a-radio>
          </a-radio-group>
        </div>

        <!-- 登录 -->
        <div v-if="currentStep === 'login'" class="step-panel">
          <h4>登录游戏账号</h4>

          <div v-if="isConversionChannel" class="channel-conversion-notice">
            <p>抖音小程序因扫码登陆不稳定已取消，请用户转成账号密码，使用账号密码渠道登陆，账号密码转换图文教程在下方连接：</p>
            <a href="https://www.kdocs.cn/l/cglzU54HkUHa" target="_blank" rel="noopener noreferrer">账号密码转换图文教程</a>
          </div>

          <!-- 支付宝扫码登录界面 -->
          <div v-else-if="selectedChannel === 1" class="alipay-login">
            <div v-if="isAlipayQrLoading" class="scan-qrcode-loading">
              <p class="scan-qrcode-loading-text">正在获取二维码...</p>
              <div
                class="scan-qrcode-progress"
                role="progressbar"
                :aria-valuenow="alipayQrProgress"
                aria-valuemin="0"
                aria-valuemax="100"
              >
                <div
                  class="scan-qrcode-progress-bar"
                  :style="{ width: `${alipayQrProgress}%` }"
                ></div>
              </div>
            </div>
            <div v-else-if="!qrcodeUrl" class="qrcode-placeholder">
              <p>点击"获取二维码"开始支付宝扫码登录</p>
            </div>
            <div v-else class="qrcode-container">
              <h5>请使用支付宝扫描二维码</h5>
              <div class="qrcode-display">
                <div class="qrcode-wrapper">
                  <div v-if="qrcodeImage" class="qrcode-content">
                    <!-- 使用Ant Design的QRCode组件 -->
                    <a-qrcode :value="qrcodeImage" :size="200" />
                    <p class="qrcode-status-text">
                      {{ isPolling ? '⏳ 等待扫码中...' : '📱 请使用支付宝扫描二维码' }}
                    </p>
                  </div>
                  <div v-else class="qrcode-loading">二维码加载中...</div>
                </div>
              </div>

              <div class="qrcode-status">
                <p v-if="isPolling" style="color: #1890ff">请在2分钟内完成扫码...</p>
                <p v-else-if="alipayLoginData" style="color: #52c41a">✅ 扫码登录成功！</p>
                <p v-else style="color: #faad14">📱 请使用支付宝扫描上方二维码</p>
              </div>
            </div>
          </div>

          <!-- 微信扫码登录界面 -->
          <div v-else-if="selectedChannel === 3" class="alipay-login">
            <div class="wx-scan-options">
              <div class="wx-area-selector">
                <span class="wx-area-label">授权渠道：</span>
                <a-select
                  v-model:value="wxScanChannel"
                  :options="WX_SCAN_CHANNEL_OPTIONS"
                  :disabled="isWxQrLoading"
                  placeholder="选择扫码授权渠道"
                  size="middle"
                  class="wx-channel-select"
                  @change="handleWxChannelChange"
                />
              </div>
              <div class="wx-area-selector">
                <span class="wx-area-label">代理地区：</span>
                <a-select
                  v-model:value="wxScanArea"
                  show-search
                  :options="WX_SCAN_AREA_OPTIONS"
                  :filter-option="filterWxScanAreaOption"
                  :disabled="isWxQrLoading"
                  placeholder="选择扫码代理地区"
                  size="middle"
                  class="wx-area-select"
                  @change="handleWxAreaChange"
                />
              </div>
            </div>
            <p v-if="wxProxyLabel" class="wx-proxy-hint">当前代理出口：{{ wxProxyLabel }}</p>
            <div v-if="isWxQrLoading" class="scan-qrcode-loading">
              <p class="scan-qrcode-loading-text">正在获取微信二维码...</p>
            </div>
            <div v-else-if="!wxQrcodeImage" class="qrcode-placeholder">
              <p v-if="wxScanStatus === 'error'" class="wx-error-summary">
                ❌ {{ wxErrorMessage || '获取微信二维码失败，请重试' }}
              </p>
              <template v-else>
                <p>微信扫码登陆官方已限制，请微信小程序用户转为手机号+验证码登陆，链接在下面，转好后请选择手机验证码渠道登陆</p>
                <a href="https://www.kdocs.cn/l/ckrF2rxSlmok" target="_blank" rel="noopener noreferrer">
                  手机号+验证码登陆转换教程
                </a>
              </template>
              <div v-if="wxScanStatus === 'error' && wxErrorJson" class="wx-error-json-box">
                <div class="wx-error-json-title">失败返回 JSON</div>
                <pre class="wx-error-json">{{ wxErrorJson }}</pre>
              </div>
            </div>
            <div v-else class="qrcode-container">
              <h5>请使用微信扫描二维码并在手机上确认</h5>
              <div class="qrcode-display">
                <div class="qrcode-wrapper">
                  <div class="qrcode-content">
                    <img
                      :src="wxQrcodeImage"
                      alt="微信登录二维码"
                      style="width: 200px; height: 200px; border-radius: 8px"
                    />
                    <p class="qrcode-status-text">
                      <span v-if="wxScanStatus === 'pending'">⏳ 等待微信扫码...</span>
                      <span v-else-if="wxScanStatus === 'scanned'">✅ 已扫码，正在获取角色信息...</span>
                      <span v-else-if="wxScanStatus === 'completed'">🎉 扫码成功！</span>
                      <span v-else-if="wxScanStatus === 'expired'" style="color: #ff4d4f">
                        ⚠️ {{ wxErrorMessage || '二维码已过期，请重新获取' }}
                      </span>
                      <span v-else-if="wxScanStatus === 'error'" style="color: #ff4d4f">
                        ❌ {{ wxErrorMessage || '扫码失败，请重试' }}
                      </span>
                    </p>
                  </div>
                </div>
              </div>
              <div class="qrcode-status">
                <p v-if="isWxPolling" style="color: #1890ff">请在5分钟内完成扫码...</p>
                <p v-else-if="wxLoginData" style="color: #52c41a">✅ 已取得角色区服，请继续</p>
              </div>
              <div
                v-if="(wxScanStatus === 'error' || wxScanStatus === 'expired') && wxErrorJson"
                class="wx-error-json-box"
              >
                <div class="wx-error-json-title">失败返回 JSON</div>
                <pre class="wx-error-json">{{ wxErrorJson }}</pre>
              </div>
            </div>
          </div>

          <!-- 账号密码登录界面 -->
          <div v-else-if="isAccountPasswordPlatform(selectedChannel)" class="password-login">
            <a-form
              ref="loginFormRef"
              :model="loginForm"
              :rules="loginRules"
              layout="vertical"
              class="login-form mt-5"
            >
              <a-form-item label="游戏账号" name="username" class="form-group">
                <a-input
                  v-model:value.trim="loginForm.username"
                  placeholder="请输入游戏账号"
                  autocomplete="username"
                  class="form-input"
                  size="large"
                />
              </a-form-item>
              <a-form-item label="游戏密码" name="password" class="form-group">
                <a-input-password
                  v-model:value.trim="loginForm.password"
                  placeholder="请输入游戏密码"
                  autocomplete="current-password"
                  class="form-input"
                  size="large"
                />
              </a-form-item>
            </a-form>
          </div>

          <!-- 手机验证码登录界面 -->
          <div v-else-if="isMobileSmsPlatform(selectedChannel)" class="mobile-sms-login">
            <a-form
              ref="mobileSmsFormRef"
              :model="mobileSmsForm"
              :rules="mobileSmsRules"
              layout="vertical"
              class="login-form mt-5"
            >
              <a-form-item label="手机号" name="mobile" class="form-group">
                <div class="mobile-sms-code-row">
                  <a-input
                    v-model:value.trim="mobileSmsForm.mobile"
                    placeholder="请输入已注册掌玩账号的 11 位手机号"
                    :maxlength="11"
                    class="form-input"
                    size="large"
                  />
                  <a-button
                    type="primary"
                    size="large"
                    class="mobile-sms-send-btn"
                    :loading="mobileSmsSending"
                    :disabled="mobileSmsSending || mobileSmsCooldown > 0 || loading"
                    @click="handleSendMobileSmsCode"
                  >
                    {{ mobileSmsCooldown > 0 ? `${mobileSmsCooldown}秒后重发` : '获取验证码' }}
                  </a-button>
                </div>
              </a-form-item>
              <a-form-item label="短信验证码" name="code" class="form-group">
                <a-input
                  v-model:value.trim="mobileSmsForm.code"
                  placeholder="请输入收到的短信验证码"
                  :maxlength="12"
                  class="form-input"
                  size="large"
                  @keyup.enter="handleNextStep"
                />
              </a-form-item>
              <p class="mobile-sms-tip">
                验证通过后将列出该手机号关联的掌玩账号，您可自由选择账号读取游戏大区并绑定。
              </p>
            </a-form>
          </div>
        </div>

        <!-- 选择掌玩账号（仅手机验证码渠道） -->
        <div v-if="currentStep === 'account'" class="step-panel">
          <h4>选择掌玩账号</h4>
          <p class="mobile-sms-account-hint">
            该手机号共查询到 {{ mobileSmsAccounts.length }} 个掌玩账号，请选择要读取大区的账号：
          </p>
          <a-radio-group
            v-model:value="selectedMobileMemberId"
            class="mobile-account-list"
          >
            <a-radio
              v-for="item in mobileSmsAccounts"
              :key="item.memberId"
              :value="item.memberId"
              class="mobile-account-item"
            >
              <div class="mobile-account-card">
                <div class="mobile-account-main">
                  <span class="mobile-account-name">{{ item.username }}</span>
                  <span v-if="item.nickname && item.nickname !== item.username" class="mobile-account-nick">
                    {{ item.nickname }}
                  </span>
                </div>
                <div class="mobile-account-meta">账号 ID：{{ item.memberId }}</div>
              </div>
            </a-radio>
          </a-radio-group>
        </div>

        <!-- 选择区服 -->
        <div v-if="currentStep === 'server'" class="step-panel">
          <div v-if="isMobileSmsPlatform(selectedChannel) && mobileSmsSelectedUsername" class="mobile-selected-summary">
            当前已选掌玩账号：<strong>{{ mobileSmsSelectedUsername }}</strong>
            <span class="mobile-selected-summary-tip">（如需更换账号，可点击下方「上一步」）</span>
          </div>
          <a-form
            ref="serverFormRef"
            :model="serverForm"
            :rules="serverRules"
            layout="vertical"
            class="server-form"
          >
            <a-form-item label="游戏区服" name="server" class="form-group">
              <a-select
                v-model:value="serverForm.server"
                placeholder="请选择游戏区服"
                size="large"
                class="form-input"
                :loading="!Array.isArray(serverList) || serverList.length === 0"
                :filter-option="filterServerOption"
                @change="handleServerChange"
              >
                <a-select-option
                  v-for="(server, index) in serverList"
                  :key="index"
                  :value="server.serverId"
                  :label="`${server.serverName} ${server.roleName || ''} (ID: ${server.serverId})`"
                >
                  <div class="server-option">
                    <span class="server-name text-4!">{{ server.serverName }}</span>
                    <span v-if="server.roleName" style="margin-left: 10px; color: #52c41a">
                      {{ server.roleName }}
                    </span>
                  </div>
                </a-select-option>
              </a-select>
            </a-form-item>
            <div v-if="!Array.isArray(serverList) || serverList.length === 0" class="no-servers">
              <p>暂无可用服务器</p>
              <p class="server-hint">请检查游戏账号信息是否正确</p>
            </div>
            <div v-if="selectedChannel === 3 && wxErrorMessage" class="wx-bind-error-box">
              <p class="wx-error-summary">❌ {{ wxErrorMessage }}</p>
              <div v-if="wxErrorJson" class="wx-error-json-box">
                <div class="wx-error-json-title">失败返回 JSON</div>
                <pre class="wx-error-json">{{ wxErrorJson }}</pre>
              </div>
            </div>
          </a-form>

          <div v-if="selectedChannel === 1 || selectedChannel === 2" class="script-server-info">
            <p>自动为您分配最优的服务器</p>
            <div v-if="selectedScriptServer" class="selected-server">
              <span>已选择: {{ selectedScriptServer.name }}</span>
            </div>
          </div>
        </div>
      </div>

      <!-- 操作按钮 -->
      <div class="modal-actions">
        <a-button
          v-if="currentStep !== 'channel'"
          class="btn btn-secondary"
          @click="handlePreviousStep"
          :disabled="loading"
          size="large"
        >
          上一步
        </a-button>

        <!-- 简单的测试按钮 -->
        <!-- <a-button
            @click="simpleTestButton"
            style="
              padding: 12px 24px;
              background-color: #ef4444;
              color: white;
              border: none;
              border-radius: 8px;
              cursor: pointer;
              margin-right: 10px;
            "
          >
            简单测试
          </a-button> -->

        <a-button
          v-if="!(currentStep === 'login' && isConversionChannel)"
          @click="handleMainButton"
          :disabled="
            loading ||
            isDouyinQrLoading ||
            isAlipayQrLoading ||
            isWxQrLoading ||
            (isPolling && !alipayLoginData) ||
            (isWxPolling && !wxLoginData) ||
            (isDouyinPolling && !douyinLoginDone)
          "
          type="primary"
          size="large"
        >
          {{
            currentStep === 'login' && selectedChannel === 2 && isDouyinQrLoading
              ? '正在获取二维码...'
              : currentStep === 'login' && ((selectedChannel === 1 && isAlipayQrLoading) || (selectedChannel === 3 && isWxQrLoading))
                ? '正在获取二维码...'
                : loading
                  ? '处理中...'
                  : currentStep === 'server'
                    ? '确认绑定'
                    : currentStep === 'account'
                      ? '读取大区'
                      : currentStep === 'login' && selectedChannel === 1
                      ? qrcodeUrl
                        ? alipayLoginData
                          ? '进入服务器选择'
                          : isPolling
                            ? '等待扫码中...'
                            : '重新扫码'
                        : '获取二维码'
                      : currentStep === 'login' && selectedChannel === 2
                        ? douyinQrB64
                          ? douyinLoginDone
                            ? '进入服务器选择'
                            : isDouyinPolling
                              ? '等待扫码中...'
                              : '重新扫码'
                          : '获取二维码'
                        : currentStep === 'login' && selectedChannel === 3
                          ? wxQrcodeImage
                            ? wxLoginData
                              ? '进入服务器选择'
                              : isWxPolling
                                ? '等待扫码中...'
                                : '重新扫码'
                            : '获取二维码'
                          : '下一步'
          }}
        </a-button>
      </div>
    </div>
  </a-modal>

  <a-modal
    v-model:open="loginProgressVisible"
    title="正在登录"
    :footer="null"
    :closable="false"
    :mask-closable="false"
    centered
    width="420px"
    class="login-progress-modal-wrap"
  >
    <div class="login-progress-modal">
      <p class="login-progress-message">{{ loginProgressMessage }}</p>
      <a-progress
        :percent="loginProgressPercent"
        :status="loginProgressStatus"
        :stroke-color="loginProgressStatus === 'success' ? '#52c41a' : undefined"
      />
    </div>
  </a-modal>
</template>

<script setup lang="ts">
import { ref, computed, watch, onBeforeUnmount } from 'vue'
import axios from '../utils/axios'
import { message, type FormInstance } from 'ant-design-vue'
import type { Rule } from 'ant-design-vue/es/form'
import { getSafeAccountPasswordError, isAccountPasswordPlatform, normalizeAccountPasswordLogin } from '../utils/accountPasswordLogin'
import {
  getSafeMobileSmsError,
  isMobileSmsPlatform,
  normalizeMobileSmsMembers,
  normalizeMobileSmsServers,
  type MobileSmsMember,
} from '../utils/mobileSmsLogin'
import {
  filterWxScanAreaOption,
  formatWxFailureJson,
  formatWxProxyLabel,
  getSafeWxReauthError,
  loadSavedWxScanArea,
  loadSavedWxScanChannel,
  saveWxScanArea,
  saveWxScanChannel,
  WX_SCAN_AREA_OPTIONS,
  WX_SCAN_CHANNEL_OPTIONS,
} from '../utils/wxReauth'

// 支付宝登录数据接口（新接口）
interface AlipayLoginData {
  userId: string
  uid: string
  authCode: string
  ctoken?: string
  pcwebToken?: string
  alipayRealUserId?: string // 支付宝真实ID，用于生成稳定的parent_id
  servers?: Array<{ serverId: string; serverName: string }>
}

// MD5哈希函数 (使用简单的MD5实现，返回24位哈希)
const generateMD5Hash = (input: string): string => {
  // 简单的MD5实现
  function md5(input: string): string {
    function rotateLeft(value: number, amount: number): number {
      return (value << amount) | (value >>> (32 - amount))
    }

    function addUnsigned(x: number, y: number): number {
      const lsw = (x & 0xffff) + (y & 0xffff)
      const msw = (x >> 16) + (y >> 16) + (lsw >> 16)
      return (msw << 16) | (lsw & 0xffff)
    }

    function F(x: number, y: number, z: number): number {
      return (x & y) | (~x & z)
    }
    function G(x: number, y: number, z: number): number {
      return (x & z) | (y & ~z)
    }
    function H(x: number, y: number, z: number): number {
      return x ^ y ^ z
    }
    function I(x: number, y: number, z: number): number {
      return y ^ (x | ~z)
    }

    function FF(
      a: number,
      b: number,
      c: number,
      d: number,
      x: number,
      s: number,
      ac: number,
    ): number {
      a = addUnsigned(a, addUnsigned(addUnsigned(F(b, c, d), x), ac))
      return addUnsigned(rotateLeft(a, s), b)
    }

    function GG(
      a: number,
      b: number,
      c: number,
      d: number,
      x: number,
      s: number,
      ac: number,
    ): number {
      a = addUnsigned(a, addUnsigned(addUnsigned(G(b, c, d), x), ac))
      return addUnsigned(rotateLeft(a, s), b)
    }

    function HH(
      a: number,
      b: number,
      c: number,
      d: number,
      x: number,
      s: number,
      ac: number,
    ): number {
      a = addUnsigned(a, addUnsigned(addUnsigned(H(b, c, d), x), ac))
      return addUnsigned(rotateLeft(a, s), b)
    }

    function II(
      a: number,
      b: number,
      c: number,
      d: number,
      x: number,
      s: number,
      ac: number,
    ): number {
      a = addUnsigned(a, addUnsigned(addUnsigned(I(b, c, d), x), ac))
      return addUnsigned(rotateLeft(a, s), b)
    }

    function convertToWordArray(input: string): number[] {
      const lMessageLength = input.length
      const lNumberOfWords_temp1 = lMessageLength + 8
      const lNumberOfWords_temp2 = (lNumberOfWords_temp1 - (lNumberOfWords_temp1 % 64)) / 64
      const lNumberOfWords = (lNumberOfWords_temp2 + 1) * 16
      const lWordArray: number[] = []
      let lBytePosition = 0
      let lByteCount = 0
      let lWordCount = 0

      while (lByteCount < lMessageLength) {
        lWordCount = (lByteCount - (lByteCount % 4)) / 4
        lBytePosition = (lByteCount % 4) * 8
        lWordArray[lWordCount] =
          lWordArray[lWordCount] | (input.charCodeAt(lByteCount) << lBytePosition)
        lByteCount++
      }

      lWordCount = (lByteCount - (lByteCount % 4)) / 4
      lBytePosition = (lByteCount % 4) * 8
      lWordArray[lWordCount] = lWordArray[lWordCount] | (0x80 << lBytePosition)
      lWordArray[lNumberOfWords - 2] = lMessageLength << 3
      lWordArray[lNumberOfWords - 1] = lMessageLength >>> 29

      return lWordArray
    }

    function wordToHex(lValue: number): string {
      let wordToHexValue = ''
      let wordToHexValue_temp = ''
      let lByte: number
      let lCount: number

      for (lCount = 0; lCount <= 3; lCount++) {
        lByte = (lValue >>> (lCount * 8)) & 255
        wordToHexValue_temp = '0' + lByte.toString(16)
        wordToHexValue =
          wordToHexValue + wordToHexValue_temp.substr(wordToHexValue_temp.length - 2, 2)
      }

      return wordToHexValue
    }

    const x = convertToWordArray(input)
    let a = 0x67452301
    let b = 0xefcdab89
    let c = 0x98badcfe
    let d = 0x10325476

    for (let k = 0; k < x.length; k += 16) {
      const AA = a
      const BB = b
      const CC = c
      const DD = d
      a = FF(a, b, c, d, x[k + 0], 7, 0xd76aa478)
      d = FF(d, a, b, c, x[k + 1], 12, 0xe8c7b756)
      c = FF(c, d, a, b, x[k + 2], 17, 0x242070db)
      b = FF(b, c, d, a, x[k + 3], 22, 0xc1bdceee)
      a = FF(a, b, c, d, x[k + 4], 7, 0xf57c0faf)
      d = FF(d, a, b, c, x[k + 5], 12, 0x4787c62a)
      c = FF(c, d, a, b, x[k + 6], 17, 0xa8304613)
      b = FF(b, c, d, a, x[k + 7], 22, 0xfd469501)
      a = FF(a, b, c, d, x[k + 8], 7, 0x698098d8)
      d = FF(d, a, b, c, x[k + 9], 12, 0x8b44f7af)
      c = FF(c, d, a, b, x[k + 10], 17, 0xffff5bb1)
      b = FF(b, c, d, a, x[k + 11], 22, 0x895cd7be)
      a = FF(a, b, c, d, x[k + 12], 7, 0x6b901122)
      d = FF(d, a, b, c, x[k + 13], 12, 0xfd987193)
      c = FF(c, d, a, b, x[k + 14], 17, 0xa679438e)
      b = FF(b, c, d, a, x[k + 15], 22, 0x49b40821)
      a = GG(a, b, c, d, x[k + 1], 5, 0xf61e2562)
      d = GG(d, a, b, c, x[k + 6], 9, 0xc040b340)
      c = GG(c, d, a, b, x[k + 11], 14, 0x265e5a51)
      b = GG(b, c, d, a, x[k + 0], 20, 0xe9b6c7aa)
      a = GG(a, b, c, d, x[k + 5], 5, 0xd62f105d)
      d = GG(d, a, b, c, x[k + 10], 9, 0x2441453)
      c = GG(c, d, a, b, x[k + 15], 14, 0xd8a1e681)
      b = GG(b, c, d, a, x[k + 4], 20, 0xe7d3fbc8)
      a = GG(a, b, c, d, x[k + 9], 5, 0x21e1cde6)
      d = GG(d, a, b, c, x[k + 14], 9, 0xc33707d6)
      c = GG(c, d, a, b, x[k + 3], 14, 0xf4d50d87)
      b = GG(b, c, d, a, x[k + 8], 20, 0x455a14ed)
      a = GG(a, b, c, d, x[k + 13], 5, 0xa9e3e905)
      d = GG(d, a, b, c, x[k + 2], 9, 0xfcefa3f8)
      c = GG(c, d, a, b, x[k + 7], 14, 0x676f02d9)
      b = GG(b, c, d, a, x[k + 12], 20, 0x8d2a4c8a)
      a = HH(a, b, c, d, x[k + 5], 4, 0xfffa3942)
      d = HH(d, a, b, c, x[k + 8], 11, 0x8771f681)
      c = HH(c, d, a, b, x[k + 11], 16, 0x6d9d6122)
      b = HH(b, c, d, a, x[k + 14], 23, 0xfde5380c)
      a = HH(a, b, c, d, x[k + 1], 4, 0xa4beea44)
      d = HH(d, a, b, c, x[k + 4], 11, 0x4bdecfa9)
      c = HH(c, d, a, b, x[k + 7], 16, 0xf6bb4b60)
      b = HH(b, c, d, a, x[k + 10], 23, 0xbebfbc70)
      a = HH(a, b, c, d, x[k + 13], 4, 0x289b7ec6)
      d = HH(d, a, b, c, x[k + 0], 11, 0xeaa127fa)
      c = HH(c, d, a, b, x[k + 3], 16, 0xd4ef3085)
      b = HH(b, c, d, a, x[k + 6], 23, 0x4881d05)
      a = HH(a, b, c, d, x[k + 9], 4, 0xd9d4d039)
      d = HH(d, a, b, c, x[k + 12], 11, 0xe6db99e5)
      c = HH(c, d, a, b, x[k + 15], 16, 0x1fa27cf8)
      b = HH(b, c, d, a, x[k + 2], 23, 0xc4ac5665)
      a = II(a, b, c, d, x[k + 0], 6, 0xf4292244)
      d = II(d, a, b, c, x[k + 7], 10, 0x432aff97)
      c = II(c, d, a, b, x[k + 14], 15, 0xab9423a7)
      b = II(b, c, d, a, x[k + 5], 21, 0xfc93a039)
      a = II(a, b, c, d, x[k + 12], 6, 0x655b59c3)
      d = II(d, a, b, c, x[k + 9], 10, 0x8f0ccc92)
      c = II(c, d, a, b, x[k + 6], 15, 0xffeff47d)
      b = II(b, c, d, a, x[k + 3], 21, 0x85845dd1)
      a = II(a, b, c, d, x[k + 10], 6, 0x6fa87e4f)
      d = II(d, a, b, c, x[k + 1], 10, 0xfe2ce6e0)
      c = II(c, d, a, b, x[k + 8], 15, 0xa3014314)
      b = II(b, c, d, a, x[k + 15], 21, 0x4e0811a1)
      a = II(a, b, c, d, x[k + 4], 6, 0xf7537e82)
      d = II(d, a, b, c, x[k + 11], 10, 0xbd3af235)
      c = II(c, d, a, b, x[k + 2], 15, 0x2ad7d2bb)
      b = II(b, c, d, a, x[k + 13], 21, 0xeb86d391)
      a = addUnsigned(a, AA)
      b = addUnsigned(b, BB)
      c = addUnsigned(c, CC)
      d = addUnsigned(d, DD)
    }

    const temp = wordToHex(a) + wordToHex(b) + wordToHex(c) + wordToHex(d)
    return temp.toLowerCase()
  }

  // 生成32位MD5，然后缩短到24位
  const fullMd5 = md5(input)
  // 取前24位字符
  return fullMd5.substring(0, 24)
}

interface ScriptServer {
  id: string
  name: string
  ip: string
  port: number
  maxAccounts: number
  currentAccounts: number
  status: string
}

interface ServerInfo {
  serverId: string
  serverName: string
  roleName?: string
  roleUpdatedAt?: number
}

interface WxLoginData {
  flowId: string
  servers: ServerInfo[]
  nickname?: string
}

interface Props {
  isOpen: boolean
  token: string
}

const props = defineProps<Props>()
const emit = defineEmits<{
  close: []
  success: []
}>()

const currentStep = ref<'channel' | 'login' | 'account' | 'server'>('channel')

// 步骤定义（手机验证码渠道增加独立的“选择账号”步骤）
const steps = computed(() =>
  isMobileSmsPlatform(selectedChannel.value)
    ? [
        { title: '选择渠道', key: 'channel' },
        { title: '手机验证', key: 'login' },
        { title: '选择账号', key: 'account' },
        { title: '选择区服', key: 'server' },
      ]
    : [
        { title: '选择渠道', key: 'channel' },
        { title: '登录', key: 'login' },
        { title: '选择区服', key: 'server' },
      ],
)

// 计算当前步骤索引
const currentStepIndex = computed(() => {
  return steps.value.findIndex((step) => step.key === currentStep.value)
})

// 手机验证码表单及流程状态
const mobileSmsFormRef = ref<FormInstance>()
const mobileSmsForm = ref({
  mobile: '',
  code: '',
})
const mobileSmsRules: Record<string, Rule[]> = {
  mobile: [
    { required: true, message: '请输入手机号', trigger: 'blur' },
    { pattern: /^1\d{10}$/, message: '请输入正确的 11 位手机号', trigger: 'blur' },
  ],
  code: [
    { required: true, message: '请输入短信验证码', trigger: 'blur' },
    { pattern: /^[A-Za-z0-9]{4,12}$/, message: '请输入有效的短信验证码', trigger: 'blur' },
  ],
}
const mobileSmsSending = ref(false)
const mobileSmsCooldown = ref(0)
let mobileSmsCooldownTimer: ReturnType<typeof setInterval> | null = null
const mobileSmsFlowId = ref('')
const mobileSmsAccounts = ref<MobileSmsMember[]>([])
const selectedMobileMemberId = ref('')
const mobileSmsSelectedUsername = ref('')
let mobileSmsGeneration = 0

const stopMobileSmsCooldown = () => {
  if (mobileSmsCooldownTimer) {
    clearInterval(mobileSmsCooldownTimer)
    mobileSmsCooldownTimer = null
  }
  mobileSmsCooldown.value = 0
}

const startMobileSmsCooldown = (seconds = 60) => {
  stopMobileSmsCooldown()
  mobileSmsCooldown.value = seconds
  mobileSmsCooldownTimer = setInterval(() => {
    mobileSmsCooldown.value -= 1
    if (mobileSmsCooldown.value <= 0) {
      stopMobileSmsCooldown()
    }
  }, 1000)
}

const clearMobileSmsState = ({ keepMobile = false } = {}) => {
  mobileSmsGeneration += 1
  stopMobileSmsCooldown()
  mobileSmsSending.value = false
  mobileSmsFlowId.value = ''
  mobileSmsAccounts.value = []
  selectedMobileMemberId.value = ''
  mobileSmsSelectedUsername.value = ''
  mobileSmsForm.value.code = ''
  if (!keepMobile) mobileSmsForm.value.mobile = ''
}

// 表单引用和数据
const loginFormRef = ref<FormInstance>()
const loginForm = ref({
  username: '',
  password: '',
})

const serverFormRef = ref<FormInstance>()
const serverForm = ref({
  server: undefined as string | undefined,
})

// 表单验证规则
const loginRules: Record<string, Rule[]> = {
  username: [
    { required: true, message: '请输入游戏用户名', trigger: 'blur' },
    { min: 1, max: 50, message: '用户名长度应在1-50字符之间', trigger: 'blur' },
  ],
  password: [
    { required: true, message: '请输入游戏密码', trigger: 'blur' },
    { min: 1, max: 100, message: '密码长度应在1-100字符之间', trigger: 'blur' },
  ],
}

const serverRules: Record<string, Rule[]> = {
  server: [{ required: true, message: '请选择游戏区服', trigger: 'change' }],
}

// 保持向后兼容的引用
const username = computed({
  get: () => loginForm.value.username,
  set: (value: string) => {
    loginForm.value.username = value
  },
})
const password = computed({
  get: () => loginForm.value.password,
  set: (value: string) => {
    loginForm.value.password = value
  },
})
const selectedChannel = ref<number>(0)
const isConversionChannel = computed(() => selectedChannel.value === 2)
const selectedServer = ref<ServerInfo | null>(null)
const serverList = ref<ServerInfo[]>([])
const loading = ref(false)
const loginProgressVisible = ref(false)
const loginProgressPercent = ref(0)
const loginProgressStatus = ref<'active' | 'success' | 'exception'>('active')
const loginProgressMessage = ref('正在验证账号密码，请稍候...')
let loginProgressTimer: ReturnType<typeof setInterval> | null = null
const scriptServers = ref<ScriptServer[]>([])
const selectedScriptServer = ref<ScriptServer | null>(null)
// 只保留网站短期绑定票据；SDK token 与密码不用于浏览器绑定请求。
const accountBindTicket = ref('')
let accountLoginGeneration = 0

const clearAccountPasswordState = () => {
  accountLoginGeneration += 1
  accountBindTicket.value = ''
  password.value = ''
  loading.value = false
}

// 支付宝扫码相关状态
const qrcodeUrl = ref<string>('')
const qrcodeImage = ref<string>('')
const isPolling = ref(false)
const alipayLoginData = ref<AlipayLoginData | null>(null)
const isAlipayQrLoading = ref(false)
const alipayQrProgress = ref(0)
let alipayQrProgressTimer: ReturnType<typeof setInterval> | null = null
let alipayQrRevealTimer: ReturnType<typeof setTimeout> | null = null
let alipayQrLoadingStartedAt = 0
const QR_MIN_LOADING_MS = 1400

// 微信扫码只在浏览器保存后端签发的短期 flowId；敏感登录凭据始终留在服务端。
const wxFlowId = ref<string>('')
const wxQrcodeImage = ref<string>('')
const wxScanStatus = ref<'pending' | 'scanned' | 'completed' | 'expired' | 'error' | ''>('')
const wxScanChannel = ref<'' | 'appstore' | 'qbbrowser'>(loadSavedWxScanChannel())
const wxScanArea = ref<string>(loadSavedWxScanArea())
const wxProxyLabel = ref<string>('')
const wxErrorMessage = ref<string>('')
const wxErrorJson = ref<string>('')
const isWxQrLoading = ref(false)
const isWxPolling = ref(false)
const wxLoginData = ref<WxLoginData | null>(null)
let wxPollTimer: ReturnType<typeof setInterval> | null = null
let wxPollInFlight = false
let wxPollErrors = 0
let wxPollDeadlineAt = 0
const WX_POLL_WINDOW_MS = 5 * 60 * 1000
const WX_POLL_REQUEST_TIMEOUT_MS = 50 * 1000

// 抖音扫码相关状态
const douyinSid = ref<string>('')
const douyinQrB64 = ref<string>('')
const isDouyinQrLoading = ref(false)
const douyinQrProgress = ref(0)
const douyinScanStatus = ref<string>('')
const douyinSmsMsg = ref<string>('')
const douyinSmsCode = ref<string>('')
const douyinSmsSubmitting = ref(false)
const isDouyinPolling = ref(false)
const douyinLoginDone = ref(false)
const douyinDyToken = ref<string>('') // 续期后的 dyToken
const douyinServers = ref<any[]>([]) // 扫码后拿到的服务器列表
const douyinUid = ref<string>('') // 抖音稳定 uid
let douyinPollTimer: ReturnType<typeof setInterval> | null = null
let douyinBindingInProgress = false // 防重：确保 handleDouyinAfterScan 只触发一次
let douyinQrProgressTimer: ReturnType<typeof setInterval> | null = null
let douyinQrRevealTimer: ReturnType<typeof setTimeout> | null = null
let douyinQrLoadingStartedAt = 0

// 获取服务器列表
const fetchScriptServers = async () => {
  try {
    console.log('🔍 开始获取服务器列表...')
    const response = await axios.get('/api/game-accounts/script-servers')

    console.log('📡 服务器响应:', response.data)

    if (response.data.success) {
      scriptServers.value = response.data.data
      // 自动选择第一个可用的服务器
      if (response.data.data.length > 0) {
        selectedScriptServer.value = response.data.data[0]
        console.log('✅ 已选择服务器:', response.data.data[0])
      } else {
        console.warn('⚠️ 没有可用的服务器')
        message.warning('没有可用的服务器，请联系管理员')
      }
    } else {
      console.error('❌ 获取服务器失败:', response.data.message)
      message.error('获取服务器失败: ' + response.data.message)
    }
  } catch (error: any) {
    console.error('❌ 获取服务器失败:', error)
    if (error.response?.status === 401) {
      message.error('认证失败，请重新登录')
    } else if (error.response?.status === 500) {
      message.error('服务器内部错误，请稍后重试')
    } else {
      message.error('网络错误，请检查网络连接')
    }
  }
}

const handleNextStep = async () => {
  if (currentStep.value !== 'channel' && isConversionChannel.value) return
  switch (currentStep.value) {
    case 'channel':
      if (isAccountPasswordPlatform(selectedChannel.value) || isMobileSmsPlatform(selectedChannel.value) || [1, 2, 3].includes(selectedChannel.value)) {
        currentStep.value = 'login'
      } else {
        message.warning('请选择账号密码、手机验证码、支付宝、抖音或微信渠道')
        return
      }
      break
    case 'login':
      // 如果是支付宝渠道，使用扫码登录
      if (selectedChannel.value === 1) {
        // 如果已经有支付宝登录数据，直接跳转到下一步
        if (alipayLoginData.value) {
          console.log('🎉 支付宝已登录，直接跳转到服务器选择')
          currentStep.value = 'server'
          return
        }
        await handleLogin()
      } else if (selectedChannel.value === 2) {
        // 抖音渠道
        if (douyinLoginDone.value) {
          currentStep.value = 'server'
          return
        }
        await handleLogin()
      } else if (selectedChannel.value === 3) {
        // 微信扫码完成后可进入角色区服选择。
        if (wxLoginData.value) {
          currentStep.value = 'server'
          return
        }
        await handleLogin()
      } else if (isMobileSmsPlatform(selectedChannel.value)) {
        try {
          await mobileSmsFormRef.value?.validateFields()
          await handleVerifyMobileSmsCode()
        } catch {
          return
        }
      } else if (isAccountPasswordPlatform(selectedChannel.value)) {
        try {
          await loginFormRef.value?.validateFields()
          await handleLogin()
        } catch (error) {
          // 验证失败时不继续执行，Ant Design Vue会自动显示错误信息
          return
        }
      }
      break
    case 'account':
      if (isMobileSmsPlatform(selectedChannel.value)) {
        await handleSelectMobileSmsAccount()
      }
      break
    case 'server':
      try {
        await serverFormRef.value?.validateFields()
        if (!selectedServer.value) {
          message.error('请选择游戏区服')
          return
        }
        if ([1, 2].includes(selectedChannel.value) && !selectedScriptServer.value) {
          message.error('请等待服务器加载完成')
          return
        }
        if (isAccountPasswordPlatform(selectedChannel.value) && !accountBindTicket.value) {
          message.error('游戏账号信息不完整，请重新登录')
          return
        }
        if (isMobileSmsPlatform(selectedChannel.value) && !mobileSmsFlowId.value) {
          message.error('验证会话已过期，请重新获取短信验证码')
          return
        }
        // 直接进行绑定
        await handleBind()
      } catch (error) {
        console.log('服务器选择验证失败:', error)
        // 验证失败时不继续执行，Ant Design Vue会自动显示错误信息
        return
      }
      break
    default:
      console.error('未知的步骤:', currentStep.value)
      break
  }
}

const clearLoginProgressTimer = () => {
  if (loginProgressTimer) {
    clearInterval(loginProgressTimer)
    loginProgressTimer = null
  }
}

const resetLoginProgress = () => {
  clearLoginProgressTimer()
  loginProgressVisible.value = false
  loginProgressPercent.value = 0
  loginProgressStatus.value = 'active'
  loginProgressMessage.value = '正在验证账号密码，请稍候...'
}

const startLoginProgress = () => {
  loginProgressVisible.value = true
  loginProgressPercent.value = 0
  loginProgressStatus.value = 'active'
  loginProgressMessage.value = '正在验证账号密码，请稍候...'
  clearLoginProgressTimer()
  loginProgressTimer = setInterval(() => {
    if (loginProgressPercent.value < 90) {
      const step = loginProgressPercent.value < 60 ? 8 : 3
      loginProgressPercent.value = Math.min(90, loginProgressPercent.value + step)
    }
  }, 200)
}

const finishLoginProgressSuccess = async () => {
  const generation = accountLoginGeneration
  clearLoginProgressTimer()
  loginProgressPercent.value = 100
  loginProgressStatus.value = 'success'
  loginProgressMessage.value = '登录成功'
  await new Promise((resolve) => setTimeout(resolve, 600))
  if (generation === accountLoginGeneration) loginProgressVisible.value = false
}

const finishLoginProgressError = async (errorMessage: string) => {
  const generation = accountLoginGeneration
  clearLoginProgressTimer()
  loginProgressStatus.value = 'exception'
  loginProgressMessage.value = errorMessage
  await new Promise((resolve) => setTimeout(resolve, 1200))
  if (generation === accountLoginGeneration) resetLoginProgress()
}

const handleLogin = async () => {
  if (isConversionChannel.value) return
  // 如果是支付宝渠道，使用扫码登录
  if (selectedChannel.value === 1) {
    await handleAlipayLogin()
    return
  }
  // 抖音渠道
  if (selectedChannel.value === 2) {
    await handleDouyinLogin()
    return
  }

  // 微信渠道使用服务端状态化扫码流程。
  if (selectedChannel.value === 3) {
    await handleWxLogin()
    return
  }

  if (!isAccountPasswordPlatform(selectedChannel.value) || loading.value) return
  // 登录只发 POST 正文。与关闭/返回/重新打开隔离，旧请求不能恢复旧票据。
  const generation = ++accountLoginGeneration
  accountBindTicket.value = ''
  serverList.value = []
  selectedServer.value = null
  serverForm.value.server = undefined
  loading.value = true
  startLoginProgress()
  try {
    const response = await axios.post('/api/game-accounts/login', {
      username: username.value,
      password: password.value.trim(),
      platform: 0,
    }, { timeout: 190_000, handleErrorLocally: true })
    if (generation !== accountLoginGeneration || !props.isOpen) return
    password.value = ''
    if (response.data.success) {
      const login = normalizeAccountPasswordLogin(response.data.data)
      if (!login) {
        const errorText = '未取得可绑定的角色区服，请确认账号已在游戏内创建角色'
        await finishLoginProgressError(errorText)
        if (generation === accountLoginGeneration) message.error(errorText, 8)
        return
      }
      accountBindTicket.value = login.bindTicket
      serverList.value = login.servers
      await finishLoginProgressSuccess()
      if (generation === accountLoginGeneration && props.isOpen) currentStep.value = 'server'
    } else {
      const errorText = getSafeAccountPasswordError(response.data, '账号密码登录失败')
      await finishLoginProgressError(errorText)
      if (generation === accountLoginGeneration) message.error(errorText, 8)
    }
  } catch (error: any) {
    if (generation !== accountLoginGeneration || !props.isOpen) return
    // 网站401已由全局拦截器处理；游戏密码401仍在当前表单显示具体原因。
    if (error.response?.status === 401 && !String(error.response?.data?.code ?? '').startsWith('ACCOUNT_PASSWORD_')) {
      resetLoginProgress()
      return
    }
    const fallback = ['ECONNABORTED', 'ETIMEDOUT'].includes(error.code)
      ? '网站登录接口响应超时，尚未取得认证结果，请稍后重试'
      : error.code === 'ERR_NETWORK' ? '网络连接失败，未收到网站登录结果，请检查网络后重试'
        : '账号密码登录失败，请稍后重试'
    const errorText = getSafeAccountPasswordError(error.response?.data, fallback)
    await finishLoginProgressError(errorText)
    if (generation === accountLoginGeneration) message.error(errorText, 8)
  } finally {
    if (generation === accountLoginGeneration) {
      password.value = ''
      loading.value = false
    }
  }
}

// 支付宝扫码登录（新接口：alipay_get_qrcode2）
const clearAlipayQrLoadingTimers = () => {
  if (alipayQrProgressTimer) {
    clearInterval(alipayQrProgressTimer)
    alipayQrProgressTimer = null
  }
  if (alipayQrRevealTimer) {
    clearTimeout(alipayQrRevealTimer)
    alipayQrRevealTimer = null
  }
}

const startAlipayQrLoading = () => {
  clearAlipayQrLoadingTimers()
  isAlipayQrLoading.value = true
  alipayQrProgress.value = 0
  alipayQrLoadingStartedAt = Date.now()
  alipayQrProgressTimer = setInterval(() => {
    const step = alipayQrProgress.value < 70 ? 8 : 3
    alipayQrProgress.value = Math.min(92, alipayQrProgress.value + step)
  }, 140)
}

const finishAlipayQrLoading = (onReveal?: () => void) => {
  const elapsed = Date.now() - alipayQrLoadingStartedAt
  const waitTime = Math.max(0, QR_MIN_LOADING_MS - elapsed)

  if (alipayQrRevealTimer) clearTimeout(alipayQrRevealTimer)
  alipayQrRevealTimer = setTimeout(() => {
    if (alipayQrProgressTimer) {
      clearInterval(alipayQrProgressTimer)
      alipayQrProgressTimer = null
    }
    alipayQrProgress.value = 100

    alipayQrRevealTimer = setTimeout(() => {
      onReveal?.()
      isAlipayQrLoading.value = false
      alipayQrProgress.value = 0
      alipayQrRevealTimer = null
    }, 280)
  }, waitTime)
}

const resetAlipayQrLoading = () => {
  clearAlipayQrLoadingTimers()
  isAlipayQrLoading.value = false
  alipayQrProgress.value = 0
}

const handleAlipayLogin = async () => {
  startAlipayQrLoading()
  loading.value = true
  try {
    const qrcodeResponse = await axios.post('/api/game-accounts/alipay_get_qrcode2', {})

    if (qrcodeResponse.data.success) {
      const { qrcodeUrl: qrUrl } = qrcodeResponse.data.data
      finishAlipayQrLoading(() => {
        qrcodeUrl.value = qrUrl
        qrcodeImage.value = qrUrl
      })

      message.success('二维码生成成功，请使用支付宝扫码')

      // 开始短轮询
      startAlipayPolling()
    } else {
      resetAlipayQrLoading()
      message.error(qrcodeResponse.data.message || '获取二维码失败')
    }
  } catch (error: any) {
    resetAlipayQrLoading()
    console.error('获取二维码失败:', error)
    message.error(error.response?.data?.message || '获取二维码失败')
  } finally {
    loading.value = false
  }
}

// 开始支付宝短轮询（新接口：alipay/add2_poll，每2秒一次）
const startAlipayPolling = () => {
  isPolling.value = true
  alipayLoginData.value = null

  // 清理旧定时器
  if ((window as any)._alipayPollTimer) {
    clearInterval((window as any)._alipayPollTimer)
  }

  let pollCount = 0
  const MAX_POLLS = 60 // 最多轮询60次 = 2分钟

  const doPoll = async () => {
    try {
      pollCount++
      const response = await axios.get('/api/game-accounts/alipay/add2_poll', { timeout: 5000 })
      const { code, data } = response.data

      if (code === 'COMPLETED' && data) {
        // 扫码成功
        clearInterval((window as any)._alipayPollTimer)
        isPolling.value = false

        alipayLoginData.value = {
          userId: data.alipayRealUserId || '',
          uid: data.alipayRealUserId || '',
          authCode: data.authCode || '',
          ctoken: data.ctoken,
          pcwebToken: data.pcwebToken,
          alipayRealUserId: data.alipayRealUserId,
          servers: data.servers || [],
        }

        // 设置服务器列表
        if (data.servers && Array.isArray(data.servers) && data.servers.length > 0) {
          serverList.value = data.servers.map((s: any) => ({
            serverId: String(s.serverId ?? s.sid ?? s.id),
            serverName: s.serverName,
          }))
          console.log(`✅ 已加载 ${serverList.value.length} 个服务器`)
          message.success(`扫码成功，加载了${serverList.value.length}个服务器！`)
        } else {
          serverList.value = []
          message.success('支付宝扫码登录成功！')
        }

        if (!selectedScriptServer.value) {
          await fetchScriptServers()
        }

        console.log('支付宝扫码成功，已加载角色区服')
        setTimeout(() => {
          currentStep.value = 'server'
        }, 500)
      } else if (code === 'EXPIRED' || code === 'NOT_FOUND' || code === 'CANCELLED') {
        clearInterval((window as any)._alipayPollTimer)
        isPolling.value = false
        const msg = response.data?.message || '二维码已过期，请重新获取'
        message.error(msg)
        qrcodeUrl.value = ''
        qrcodeImage.value = ''
      } else if (pollCount >= MAX_POLLS) {
        clearInterval((window as any)._alipayPollTimer)
        isPolling.value = false
        message.error('扫码超时，请重新获取二维码')
        qrcodeUrl.value = ''
        qrcodeImage.value = ''
      }
      // code === 'PENDING' 继续等待
    } catch (error: any) {
      const errCode = error.response?.data?.code
      const errMsg = error.response?.data?.message
      if (errCode === 'EXPIRED' || errCode === 'NOT_FOUND') {
        // 二维码过期或会话不存在，停止轮询
        clearInterval((window as any)._alipayPollTimer)
        isPolling.value = false
        message.error(errMsg || '二维码已过期，请重新获取')
        qrcodeUrl.value = ''
        qrcodeImage.value = ''
      } else {
        // 其他网络错误不中断轮询，继续等待
        console.error('轮询失败:', error)
      }
    }
  }

  ;(window as any)._alipayPollTimer = setInterval(doPoll, 2000)
}

// ===================== 抖音扫码登录 =====================

const clearDouyinQrLoadingTimers = () => {
  if (douyinQrProgressTimer) {
    clearInterval(douyinQrProgressTimer)
    douyinQrProgressTimer = null
  }
  if (douyinQrRevealTimer) {
    clearTimeout(douyinQrRevealTimer)
    douyinQrRevealTimer = null
  }
}

const startDouyinQrLoading = () => {
  clearDouyinQrLoadingTimers()
  isDouyinQrLoading.value = true
  douyinQrProgress.value = 0
  douyinQrLoadingStartedAt = Date.now()
  douyinQrProgressTimer = setInterval(() => {
    const step = douyinQrProgress.value < 70 ? 8 : 3
    douyinQrProgress.value = Math.min(92, douyinQrProgress.value + step)
  }, 140)
}

const finishDouyinQrLoading = (qrB64?: string) => {
  const elapsed = Date.now() - douyinQrLoadingStartedAt
  const waitTime = Math.max(0, QR_MIN_LOADING_MS - elapsed)

  if (douyinQrRevealTimer) clearTimeout(douyinQrRevealTimer)
  douyinQrRevealTimer = setTimeout(() => {
    if (douyinQrProgressTimer) {
      clearInterval(douyinQrProgressTimer)
      douyinQrProgressTimer = null
    }
    douyinQrProgress.value = 100

    douyinQrRevealTimer = setTimeout(() => {
      if (qrB64) douyinQrB64.value = qrB64
      isDouyinQrLoading.value = false
      douyinQrProgress.value = 0
      douyinQrRevealTimer = null
    }, 280)
  }, waitTime)
}

const resetDouyinQrLoading = () => {
  clearDouyinQrLoadingTimers()
  isDouyinQrLoading.value = false
  douyinQrProgress.value = 0
}

// 停止抖音轮询
const stopDouyinPoll = () => {
  if (douyinPollTimer) {
    clearInterval(douyinPollTimer)
    douyinPollTimer = null
  }
  isDouyinPolling.value = false
  douyinBindingInProgress = false
}

// 发起抖音登录（获取二维码）
const handleDouyinLogin = async () => {
  if (isConversionChannel.value) return
  stopDouyinPoll()
  douyinBindingInProgress = false
  douyinSid.value = ''
  douyinQrB64.value = ''
  douyinScanStatus.value = 'waiting'
  douyinLoginDone.value = false
  douyinSmsCode.value = ''
  douyinSmsMsg.value = ''
  startDouyinQrLoading()
  loading.value = true
  try {
    const res = await axios.post('/api/douyin/scan/start', { force: true })
    if (!res.data.ok) {
      resetDouyinQrLoading()
      message.error(res.data.err || '获取抖音二维码失败')
      return
    }
    douyinSid.value = res.data.sid || ''
    // 内置小程序扫码在 start 直接返回二维码图片，poll 仅返回状态；保留 poll 补图兼容。
    if (res.data.qr_png_b64) {
      finishDouyinQrLoading(res.data.qr_png_b64)
    }
    startDouyinPoll()
  } catch (err: any) {
    resetDouyinQrLoading()
    message.error(err.response?.data?.err || '连接抖音扫码服务失败')
  } finally {
    loading.value = false
  }
}

// 轮询抖音扫码状态
const startDouyinPoll = () => {
  stopDouyinPoll()
  const sid = douyinSid.value
  if (!sid) return
  let inFlight = false
  let consecutiveErrors = 0
  isDouyinPolling.value = true
  // 每轮扫码独立处理请求；关闭、重扫或成功后忽略仍在途中的旧响应。
  const isCurrent = () => isDouyinPolling.value && douyinSid.value === sid && douyinPollTimer === timer
  const timer = setInterval(async () => {
    if (!isCurrent() || inFlight) return
    inFlight = true
    try {
      const res = await axios.get('/api/douyin/scan/poll', {
        params: { sid },
        handleErrorLocally: true,
      })
      if (!isCurrent()) return
      consecutiveErrors = 0
      const d = res.data
      if (d.qr_png_b64) {
        if (isDouyinQrLoading.value && !douyinQrB64.value) {
          finishDouyinQrLoading(d.qr_png_b64)
        } else {
          douyinQrB64.value = d.qr_png_b64
        }
      }
      douyinScanStatus.value = d.scan_status || ''

      if (d.scan_status === 'verify_sms') {
        douyinSmsMsg.value = d.msg || '请输入短信验证码'
      } else if (d.scan_status === 'confirmed' && d.game_ok) {
        // 扫码成功，调 /bind 取服务器列表（防重：确保只触发一次）
        if (douyinBindingInProgress) return
        stopDouyinPoll()
        douyinBindingInProgress = true
        await handleDouyinAfterScan(d)
      } else if (d.scan_status === 'expired' || d.scan_status === 'error') {
        stopDouyinPoll()
        resetDouyinQrLoading()
        message.warning(d.err || d.scan_err || '二维码已过期，请重新获取')
      }
    } catch (err: any) {
      if (!isCurrent()) return
      const status = err.response?.status
      if (status === 401) {
        stopDouyinPoll() // 网站登录失效仍由全局拦截器处理。
        return
      }
      console.error('[douyinPoll] 轮询失败:', err.message)
      const retryable = !status || status === 408 || status === 429 || status >= 500
      if (retryable && ++consecutiveErrors < 3) return
      stopDouyinPoll()
      resetDouyinQrLoading()
      douyinScanStatus.value = 'error'
      message.error(err.response?.data?.err || '扫码服务暂时无法连接，请重新获取二维码')
    } finally {
      inFlight = false
    }
  }, 2000)
  douyinPollTimer = timer
}

// 扫码确认后：取服务器列表
const handleDouyinAfterScan = async (scanResult: any) => {
  loading.value = true
  try {
    // 传递本次服务端签发的 sid，后端按小程序扫码结果读取果园 SDK uid 与区服列表
    const resp = await axios.post('/api/douyin/scan/bind', {
      sid: douyinSid.value,
      dy_code: scanResult.dy_code || scanResult.code || '',
      dy_anonymous_code: scanResult.dy_anonymous_code || scanResult.anonymousCode || '',
      dy_is_login: scanResult.dy_is_login ?? scanResult.isLogin ?? true,
      sessionid: scanResult.sessionid || '',
      douyin_uid: scanResult.uid || scanResult.douyin_uid || '',
    })
    if (!resp.data.ok) {
      douyinScanStatus.value = 'error'
      message.error(resp.data.err || '获取服务器列表失败')
      return
    }
    douyinDyToken.value = resp.data.dyToken
    douyinServers.value = resp.data.servers || []
    douyinUid.value = resp.data.uid || resp.data.douyin_uid || scanResult.uid || scanResult.douyin_uid || ''
    douyinLoginDone.value = true

    // 把抖音服务器列表推进 serverList 供选择
    serverList.value = douyinServers.value.map((s: any) => ({
      serverId: s.grpId || s.serverId,
      serverName: s.serverName || `s${s.grpId || s.serverId}区`,
    }))

    message.success('抖音扫码成功，请选择区服')
    setTimeout(() => {
      currentStep.value = 'server'
    }, 500)
  } catch (err: any) {
    douyinScanStatus.value = 'error'
    message.error(err.response?.data?.err || '取服务器列表失败')
  } finally {
    loading.value = false
    douyinBindingInProgress = false
  }
}

// 提交短信验证码
const handleDouyinSmsVerify = async () => {
  if (isConversionChannel.value) return
  if (!douyinSid.value || !douyinSmsCode.value.trim()) return
  douyinSmsSubmitting.value = true
  try {
    const res = await axios.post('/api/douyin/scan/verify', {
      sid: douyinSid.value,
      code: douyinSmsCode.value.trim(),
    })
    if (res.data.ok) {
      douyinSmsCode.value = ''
      message.success('验证码已提交，等待确认')
    } else {
      message.error(res.data.msg || '验证码提交失败')
    }
  } catch (err: any) {
    message.error('提交验证码失败')
  } finally {
    douyinSmsSubmitting.value = false
  }
}

const normalizeWxQrcodeImage = (raw: unknown) => {
  const value = String(raw || '').trim()
  if (!value || value.startsWith('data:image/') || /^https?:\/\//i.test(value)) return value
  return `data:image/jpeg;base64,${value}`
}

const normalizeWxServer = (raw: any): ServerInfo | null => {
  const serverId = String(raw?.serverId ?? raw?.id ?? '').trim()
  if (!serverId) return null
  return {
    serverId,
    // 奇幻果园的角色列表没有权威区服名称，统一按协议服 ID 组合。
    serverName: `s${serverId}区`,
    roleName: String(raw?.roleName ?? '').trim(),
    roleUpdatedAt: Number(raw?.roleUpdatedAt || 0),
  }
}

const stopWxPolling = () => {
  if (wxPollTimer) {
    clearInterval(wxPollTimer)
    wxPollTimer = null
  }
  isWxPolling.value = false
  wxPollInFlight = false
  wxPollDeadlineAt = 0
}

const clearWxState = () => {
  stopWxPolling()
  wxFlowId.value = ''
  wxQrcodeImage.value = ''
  wxScanStatus.value = ''
  wxProxyLabel.value = ''
  wxErrorMessage.value = ''
  wxErrorJson.value = ''
  wxLoginData.value = null
  wxPollErrors = 0
}

const cancelWxFlow = async () => {
  const flowId = wxFlowId.value
  stopWxPolling()
  if (!flowId) return
  try {
    await axios.post('/api/game-accounts/wx/cancel', { flow_id: flowId })
  } catch {
    // 关闭弹窗和重新扫码时取消失败不影响本地清理，服务端会按 TTL 回收。
  }
}

const finishWxLogin = async (data: any) => {
  const rawServers = Array.isArray(data?.servers)
    ? data.servers
    : Array.isArray(data?.server_list?.servers)
      ? data.server_list.servers
      : []
  const servers = rawServers
    .map(normalizeWxServer)
    .filter((server: ServerInfo | null): server is ServerInfo => server !== null)

  if (servers.length === 0) {
    stopWxPolling()
    wxScanStatus.value = 'error'
    wxErrorMessage.value = '微信登录成功，但该账号没有可绑定的角色区服'
    wxErrorJson.value = formatWxFailureJson(data)
    message.warning(wxErrorMessage.value)
    return
  }

  stopWxPolling()
  wxScanStatus.value = 'completed'
  wxErrorMessage.value = ''
  wxErrorJson.value = ''
  serverList.value = servers
  selectedServer.value = null
  serverForm.value.server = undefined
  wxLoginData.value = {
    flowId: wxFlowId.value,
    servers,
    nickname: String(data?.nickname ?? data?.server_list?.nickname ?? '').trim(),
  }

  message.success(`微信扫码成功，已加载 ${servers.length} 个角色区服`)
  currentStep.value = 'server'
}

const expireWxPolling = () => {
  stopWxPolling()
  wxScanStatus.value = 'expired'
  message.warning('微信二维码已超时，请重新获取')
}

const pollWxLogin = async () => {
  if (!wxFlowId.value || wxPollInFlight || !isWxPolling.value) return
  const remainingMs = wxPollDeadlineAt - Date.now()
  if (remainingMs <= 0) {
    expireWxPolling()
    return
  }

  wxPollInFlight = true
  const pollingFlowId = wxFlowId.value
  try {
    const response = await axios.get('/api/game-accounts/wx/poll', {
      params: { flow_id: pollingFlowId },
      // wxcode-go 单次 poll 最长约 35 秒；同时不允许请求越过本轮 5 分钟截止时间。
      timeout: Math.max(1, Math.min(WX_POLL_REQUEST_TIMEOUT_MS, remainingMs)),
    })
    // 用户取消或重新生成二维码后，丢弃旧 flow 的迟到响应。
    if (pollingFlowId !== wxFlowId.value || !isWxPolling.value) return
    const body = response.data || {}
    const data = body.data || {}
    const status = String(
      data.status ?? body.status ?? (typeof body.code === 'string' ? body.code : ''),
    ).toUpperCase()
    wxPollErrors = 0

    const responseServers = Array.isArray(data.servers) ? data.servers : data.server_list?.servers
    const hasServers = Array.isArray(responseServers) && responseServers.length > 0
    const isReady = status === 'COMPLETED' || status === 'SUCCESS'
    if (isReady || (!status && hasServers)) {
      await finishWxLogin(data)
    } else if (['SCANNED', 'AUTHORIZED', 'PROCESSING', 'FINALIZING'].includes(status)) {
      wxScanStatus.value = 'scanned'
    } else if (['EXPIRED', 'CANCELLED', 'NOT_FOUND'].includes(status)) {
      stopWxPolling()
      wxScanStatus.value = 'expired'
      wxErrorMessage.value = getSafeWxReauthError(body, '微信二维码已过期，请重新获取')
      wxErrorJson.value = formatWxFailureJson(body, response.status)
      message.warning(wxErrorMessage.value)
    } else if (body.success === false && !['PENDING', 'WAITING', ''].includes(status)) {
      stopWxPolling()
      wxScanStatus.value = 'error'
      wxErrorMessage.value = getSafeWxReauthError(body, '微信扫码登录失败')
      wxErrorJson.value = formatWxFailureJson(body, response.status)
      message.error(wxErrorMessage.value)
    } else if (Date.now() >= wxPollDeadlineAt) {
      expireWxPolling()
    } else {
      wxScanStatus.value = 'pending'
    }
  } catch (error: any) {
    if (pollingFlowId !== wxFlowId.value || !isWxPolling.value) return
    if (Date.now() >= wxPollDeadlineAt) {
      expireWxPolling()
      return
    }
    wxPollErrors += 1
    if (wxPollErrors >= 3) {
      stopWxPolling()
      wxScanStatus.value = 'error'
      wxErrorMessage.value = getSafeWxReauthError(
        error.response?.data,
        error.message || '微信扫码状态查询失败，请重试',
      )
      wxErrorJson.value = formatWxFailureJson(
        error.response?.data,
        error.response?.status,
        error.message,
      )
      message.error(wxErrorMessage.value)
    }
  } finally {
    if (pollingFlowId === wxFlowId.value) wxPollInFlight = false
  }
}

const startWxPolling = () => {
  stopWxPolling()
  wxPollErrors = 0
  wxErrorMessage.value = ''
  wxErrorJson.value = ''
  wxPollDeadlineAt = Date.now() + WX_POLL_WINDOW_MS
  isWxPolling.value = true
  wxScanStatus.value = 'pending'
  void pollWxLogin()
  wxPollTimer = setInterval(() => void pollWxLogin(), 2000)
}

const handleWxChannelChange = (value: unknown) => {
  const normalized = String(value ?? '').trim().toLowerCase()
  const nextChannel =
    normalized === 'appstore' || normalized === 'qbbrowser' ? normalized : ''
  wxScanChannel.value = nextChannel
  saveWxScanChannel(nextChannel)
  if (selectedChannel.value === 3 && (wxQrcodeImage.value || isWxPolling.value)) {
    void handleWxLogin()
  }
}

const handleWxAreaChange = (value: unknown) => {
  const nextArea = String(value ?? '').trim()
  wxScanArea.value = nextArea
  saveWxScanArea(nextArea)
  if (selectedChannel.value === 3 && (wxQrcodeImage.value || isWxPolling.value)) {
    void handleWxLogin()
  }
}

const handleWxLogin = async () => {
  if (isConversionChannel.value) return
  if (wxFlowId.value) await cancelWxFlow()
  clearWxState()
  isWxQrLoading.value = true
  try {
    const payload: Record<string, string> = {}
    if (wxScanArea.value) payload.area = wxScanArea.value
    if (wxScanChannel.value) payload.channel = wxScanChannel.value
    const response = await axios.post('/api/game-accounts/wx/qrcode', payload)
    const body = response.data || {}
    const data = body.data || {}
    const flowId = String(data.flow_id ?? data.flowId ?? '').trim()
    const qrcodeImage = normalizeWxQrcodeImage(
      data.image_base64 ?? data.qrcodeImage ?? data.qrcode_image ?? data.qrcode,
    )
    const success = body.success === true || body.code === 200
    if (!success || !flowId || !qrcodeImage) {
      wxScanStatus.value = 'error'
      wxErrorMessage.value = getSafeWxReauthError(body, '微信二维码响应不完整')
      wxErrorJson.value = formatWxFailureJson(body, response.status)
      message.error(wxErrorMessage.value)
      return
    }

    wxFlowId.value = flowId
    wxQrcodeImage.value = qrcodeImage
    wxProxyLabel.value = formatWxProxyLabel(data.proxy)
    message.success('微信二维码已生成，请扫码确认')
    startWxPolling()
  } catch (error: any) {
    clearWxState()
    wxScanStatus.value = 'error'
    wxErrorMessage.value = getSafeWxReauthError(
      error.response?.data,
      error.message || '获取微信二维码失败',
    )
    wxErrorJson.value = formatWxFailureJson(
      error.response?.data,
      error.response?.status,
      error.message,
    )
    message.error(wxErrorMessage.value)
  } finally {
    isWxQrLoading.value = false
  }
}

const handleAccountPasswordBind = async () => {
  if (loading.value) return
  if (!selectedServer.value || !accountBindTicket.value) {
    message.error('登录凭据已失效，请重新输入账号密码')
    return
  }
  // 区服和身份由后端票据再校验，浏览器不提交密码、SDK token 或自造 parent_id。
  const generation = accountLoginGeneration
  loading.value = true
  try {
    const response = await axios.post('/api/game-accounts/bind', {
      username: username.value,
      server_id: selectedServer.value.serverId,
      platform: 0,
      bindTicket: accountBindTicket.value,
    }, { timeout: 190_000, handleErrorLocally: true })
    if (generation !== accountLoginGeneration || !props.isOpen) return
    if (response.data.success) {
      message.success('游戏账号绑定成功！')
      resetForm()
      emit('success')
      emit('close')
    } else {
      message.error(getSafeAccountPasswordError(response.data, '账号绑定失败'))
      if (response.data.code === 'ACCOUNT_PASSWORD_BIND_EXPIRED') {
        clearAccountPasswordState()
        currentStep.value = 'login'
      }
    }
  } catch (error: any) {
    if (generation !== accountLoginGeneration || !props.isOpen) return
    const body = error.response?.data
    message.error(getSafeAccountPasswordError(body, '账号绑定失败，请稍后重试'))
    if (body?.code === 'ACCOUNT_PASSWORD_BIND_EXPIRED') {
      clearAccountPasswordState()
      currentStep.value = 'login'
    }
  } finally {
    if (generation === accountLoginGeneration) loading.value = false
  }
}

const handleSendMobileSmsCode = async () => {
  if (!isMobileSmsPlatform(selectedChannel.value) || mobileSmsSending.value || mobileSmsCooldown.value > 0) return
  const mobile = mobileSmsForm.value.mobile.trim()
  if (!/^1\d{10}$/.test(mobile)) {
    message.warning('请输入正确的 11 位手机号')
    return
  }
  const generation = ++mobileSmsGeneration
  mobileSmsSending.value = true
  try {
    const response = await axios.post(
      '/api/game-accounts/mobile-sms/send-code',
      { mobile },
      { timeout: 70_000, handleErrorLocally: true },
    )
    if (generation !== mobileSmsGeneration || !props.isOpen) return
    if (response.data?.success && typeof response.data?.data?.flowId === 'string') {
      mobileSmsFlowId.value = response.data.data.flowId
      mobileSmsAccounts.value = []
      selectedMobileMemberId.value = ''
      mobileSmsSelectedUsername.value = ''
      const cd = Number(response.data.data.cooldownSeconds)
      startMobileSmsCooldown(Number.isFinite(cd) && cd > 0 ? cd : 60)
      message.success('短信验证码已发送，请查收')
    } else {
      message.error(getSafeMobileSmsError(response.data, '发送短信验证码失败'), 6)
    }
  } catch (error: any) {
    if (generation !== mobileSmsGeneration || !props.isOpen) return
    if (error.response?.status === 401 && !String(error.response?.data?.code ?? '').startsWith('MOBILE_SMS_')) return
    message.error(getSafeMobileSmsError(error.response?.data, '发送短信验证码失败，请稍后重试'), 6)
  } finally {
    if (generation === mobileSmsGeneration) mobileSmsSending.value = false
  }
}

const handleVerifyMobileSmsCode = async () => {
  if (!isMobileSmsPlatform(selectedChannel.value) || loading.value) return
  if (!mobileSmsFlowId.value) {
    message.warning('请先点击“获取验证码”')
    return
  }
  const code = mobileSmsForm.value.code.trim()
  const generation = mobileSmsGeneration
  loading.value = true
  loginProgressMessage.value = '正在校验短信验证码并获取账号列表...'
  startLoginProgress()
  loginProgressMessage.value = '正在校验短信验证码并获取账号列表...'
  try {
    const response = await axios.post(
      '/api/game-accounts/mobile-sms/verify-code',
      { flowId: mobileSmsFlowId.value, code },
      { timeout: 130_000, handleErrorLocally: true },
    )
    if (generation !== mobileSmsGeneration || !props.isOpen) return
    mobileSmsForm.value.code = ''
    if (response.data?.success) {
      const members = normalizeMobileSmsMembers(response.data.data)
      if (!members.length) {
        const errorText = '该手机号未查询到可登录的掌玩账号'
        await finishLoginProgressError(errorText)
        if (generation === mobileSmsGeneration) message.error(errorText, 6)
        return
      }
      mobileSmsAccounts.value = members
      selectedMobileMemberId.value = members[0].memberId
      mobileSmsSelectedUsername.value = ''
      serverList.value = []
      selectedServer.value = null
      serverForm.value.server = undefined
      await finishLoginProgressSuccess()
      if (generation === mobileSmsGeneration && props.isOpen) currentStep.value = 'account'
    } else {
      const errorText = getSafeMobileSmsError(response.data, '短信验证码校验失败')
      await finishLoginProgressError(errorText)
      if (generation === mobileSmsGeneration) {
        message.error(errorText, 6)
        if (response.data?.code === 'MOBILE_SMS_FLOW_EXPIRED') mobileSmsFlowId.value = ''
      }
    }
  } catch (error: any) {
    if (generation !== mobileSmsGeneration || !props.isOpen) return
    if (error.response?.status === 401 && !String(error.response?.data?.code ?? '').startsWith('MOBILE_SMS_')) {
      resetLoginProgress()
      return
    }
    const body = error.response?.data
    const errorText = getSafeMobileSmsError(body, '短信验证码校验失败，请稍后重试')
    await finishLoginProgressError(errorText)
    if (generation === mobileSmsGeneration) {
      message.error(errorText, 6)
      if (body?.code === 'MOBILE_SMS_FLOW_EXPIRED') mobileSmsFlowId.value = ''
    }
  } finally {
    if (generation === mobileSmsGeneration) loading.value = false
  }
}

const handleSelectMobileSmsAccount = async () => {
  if (!isMobileSmsPlatform(selectedChannel.value) || loading.value) return
  if (!mobileSmsFlowId.value) {
    message.error('选号会话已过期，请重新获取短信验证码')
    currentStep.value = 'login'
    return
  }
  if (!selectedMobileMemberId.value) {
    message.warning('请先选择一个掌玩账号')
    return
  }
  const generation = mobileSmsGeneration
  loading.value = true
  serverList.value = []
  selectedServer.value = null
  serverForm.value.server = undefined
  startLoginProgress()
  loginProgressMessage.value = '正在登录所选账号并读取游戏大区，请稍候...'
  try {
    const response = await axios.post(
      '/api/game-accounts/mobile-sms/select-account',
      { flowId: mobileSmsFlowId.value, memberId: selectedMobileMemberId.value },
      { timeout: 190_000, handleErrorLocally: true },
    )
    if (generation !== mobileSmsGeneration || !props.isOpen) return
    if (response.data?.success) {
      const servers = normalizeMobileSmsServers(response.data.data)
      if (!servers.length) {
        const errorText = '该掌玩账号下暂无已创建角色的奇幻果园大区，请切换其他账号'
        await finishLoginProgressError(errorText)
        if (generation === mobileSmsGeneration) message.error(errorText, 6)
        return
      }
      mobileSmsSelectedUsername.value = String(response.data.data?.username || '')
      serverList.value = servers
      await finishLoginProgressSuccess()
      if (generation === mobileSmsGeneration && props.isOpen) currentStep.value = 'server'
    } else {
      const errorText = getSafeMobileSmsError(response.data, '读取大区列表失败')
      await finishLoginProgressError(errorText)
      if (generation === mobileSmsGeneration) {
        message.error(errorText, 8)
        if (response.data?.code === 'MOBILE_SMS_FLOW_EXPIRED') {
          clearMobileSmsState({ keepMobile: true })
          currentStep.value = 'login'
        }
      }
    }
  } catch (error: any) {
    if (generation !== mobileSmsGeneration || !props.isOpen) return
    if (error.response?.status === 401 && !String(error.response?.data?.code ?? '').startsWith('MOBILE_SMS_')) {
      resetLoginProgress()
      return
    }
    const body = error.response?.data
    const errorText = getSafeMobileSmsError(body, '读取大区列表失败，请稍后重试')
    await finishLoginProgressError(errorText)
    if (generation === mobileSmsGeneration) {
      message.error(errorText, 8)
      if (body?.code === 'MOBILE_SMS_FLOW_EXPIRED') {
        clearMobileSmsState({ keepMobile: true })
        currentStep.value = 'login'
      }
    }
  } finally {
    if (generation === mobileSmsGeneration) loading.value = false
  }
}

const handleMobileSmsBind = async () => {
  if (loading.value) return
  if (!selectedServer.value || !mobileSmsFlowId.value) {
    message.error('验证会话已失效，请重新获取短信验证码')
    return
  }
  const generation = mobileSmsGeneration
  loading.value = true
  try {
    const response = await axios.post(
      '/api/game-accounts/mobile-sms/bind',
      {
        flowId: mobileSmsFlowId.value,
        server_id: selectedServer.value.serverId,
      },
      { timeout: 190_000, handleErrorLocally: true },
    )
    if (generation !== mobileSmsGeneration || !props.isOpen) return
    if (response.data?.success) {
      message.success('手机验证码账号绑定成功！')
      resetForm()
      emit('success')
      emit('close')
    } else {
      message.error(getSafeMobileSmsError(response.data, '账号绑定失败'), 6)
      if (response.data?.code === 'MOBILE_SMS_BIND_EXPIRED') {
        clearMobileSmsState({ keepMobile: true })
        currentStep.value = 'login'
      }
    }
  } catch (error: any) {
    if (generation !== mobileSmsGeneration || !props.isOpen) return
    const body = error.response?.data
    message.error(getSafeMobileSmsError(body, '账号绑定失败，请稍后重试'), 6)
    if (body?.code === 'MOBILE_SMS_BIND_EXPIRED') {
      clearMobileSmsState({ keepMobile: true })
      currentStep.value = 'login'
    }
  } finally {
    if (generation === mobileSmsGeneration) loading.value = false
  }
}

const handleBind = async () => {
  if (isConversionChannel.value) return
  if (isAccountPasswordPlatform(selectedChannel.value)) {
    await handleAccountPasswordBind()
    return
  }
  if (isMobileSmsPlatform(selectedChannel.value)) {
    await handleMobileSmsBind()
    return
  }

  if (!selectedServer.value) {
    message.error('请选择游戏区服')
    return
  }
  if (selectedChannel.value !== 3 && !selectedScriptServer.value) {
    message.error('服务器未加载完成')
    return
  }
  if (![1, 2, 3].includes(selectedChannel.value)) {
    message.error('请选择支持的游戏渠道')
    return
  }

  loading.value = true
  try {
    // 抖音扫码登录绑定流程
    if (selectedChannel.value === 2 && douyinLoginDone.value) {
      console.log('🎮 使用抖音小程序扫码登录绑定流程')
      const bindPayload = {
        sid: douyinSid.value,
        dyToken: douyinDyToken.value,
        server_id: selectedServer.value.serverId ?? selectedServer.value.grpId,
        server_name:
          selectedServer.value.serverName ||
          `s${selectedServer.value.serverId ?? selectedServer.value.grpId}区`,
        douyin_uid: douyinUid.value,
        nickname: douyinUid.value ? `DY_${douyinUid.value}` : '抖音用户',
      }
      // 后端先认证 SDK 身份查重，再绑定；不将凭据写入控制台。
      const resp = await axios.post('/api/douyin/scan/bind_confirm', bindPayload, { timeout: 240_000 })
      if (resp.data.ok) {
        message.success('抖音账号绑定成功！')
        resetForm()
        emit('success')
        emit('close')
      } else {
        message.error(resp.data.err || '抖音绑定失败')
      }
      loading.value = false
      return
    }

    // 检查是否是支付宝扫码登录
    if (selectedChannel.value === 1 && alipayLoginData.value) {
      console.log('🎮 使用支付宝扫码登录绑定流程')

      // 生成 parent_id：支付宝真实ID+服务器ID 的MD5哈希
      const alipayRealId = alipayLoginData.value.alipayRealUserId || alipayLoginData.value.uid
      const parentIdInput = `${alipayRealId}${selectedServer.value.serverId}`
      const parentId = generateMD5Hash(parentIdInput)


      const bindPayload = {
        authCode: alipayLoginData.value.authCode,
        serverId: selectedServer.value.serverId,
        serverName: selectedServer.value.serverName,
        parent_id: parentId,
        alipayRealUserId: alipayRealId,
        ctoken: alipayLoginData.value.ctoken,
        pcwebToken: alipayLoginData.value.pcwebToken,
      }

      console.log('正在绑定支付宝角色')

      const response = await axios.post('/api/game-accounts/alipay_bind2', bindPayload)

      if (response.data.success) {
        message.success('支付宝账号绑定成功！')
        resetForm()
        emit('success')
        emit('close')
      } else {
        message.error(response.data.message || '支付宝绑定失败')
      }
    } else if (selectedChannel.value === 3) {
      if (!wxLoginData.value || !wxFlowId.value) {
        message.error('微信扫码状态已失效，请重新扫码')
        return
      }

      // flow_id 是网页后端生成的短期句柄；前端不接触游戏 token、OpenID 或脚本 bind_token。
      wxErrorMessage.value = ''
      wxErrorJson.value = ''
      const response = await axios.post('/api/game-accounts/bind_wx', {
        flow_id: wxFlowId.value,
        server_id: selectedServer.value.serverId,
      })

      if (response.data.success || response.data.code === 200) {
        message.success('微信账号绑定成功！')
        resetForm()
        emit('success')
        emit('close')
      } else {
        wxErrorMessage.value = getSafeWxReauthError(response.data, '微信绑定失败')
        wxErrorJson.value = formatWxFailureJson(response.data, response.status)
        message.error(wxErrorMessage.value)
      }
    }
  } catch (error: any) {
    const errorBody = error.response?.data
    if (selectedChannel.value === 3) {
      wxErrorMessage.value = getSafeWxReauthError(errorBody, error.message || '绑定失败，请重试')
      wxErrorJson.value = formatWxFailureJson(errorBody, error.response?.status, error.message)
      message.error(wxErrorMessage.value)
    } else {
      message.error(errorBody?.message || errorBody?.msg || errorBody?.err || '绑定失败，请重试')
    }
  } finally {
    loading.value = false
  }
}

const resetForm = () => {
  clearAccountPasswordState()
  loading.value = false
  resetLoginProgress()
  currentStep.value = 'channel'
  loginForm.value = {
    username: '',
    password: '',
  }
  serverForm.value = {
    server: undefined,
  }
  loginFormRef.value?.resetFields()
  serverFormRef.value?.resetFields()
  selectedChannel.value = 0
  selectedServer.value = null
  serverList.value = []
  selectedScriptServer.value = null

  // 清理支付宝相关状态
  resetAlipayQrLoading()
  qrcodeUrl.value = ''
  qrcodeImage.value = ''
  isPolling.value = false
  alipayLoginData.value = null
  // 清理支付宝轮询定时器
  if ((window as any)._alipayPollTimer) {
    clearInterval((window as any)._alipayPollTimer)
    ;(window as any)._alipayPollTimer = null
  }

  // 清理手机验证码状态
  clearMobileSmsState()
  mobileSmsFormRef.value?.resetFields()

  // 清理微信扫码状态（服务端流程由成功绑定、显式取消或 TTL 回收）。
  clearWxState()
  isWxQrLoading.value = false

  // 清理抖音相关状态
  stopDouyinPoll()
  resetDouyinQrLoading()
  douyinSid.value = ''
  douyinQrB64.value = ''
  douyinScanStatus.value = ''
  douyinSmsCode.value = ''
  douyinSmsMsg.value = ''
  isDouyinPolling.value = false
  douyinLoginDone.value = false
  douyinDyToken.value = ''
  douyinServers.value = []
  douyinUid.value = ''
}

// 处理服务器选择变化
const handleServerChange = (serverId: string) => {
  console.log('服务器选择变化:', serverId)
  const server = serverList.value.find((s) => s.serverId === serverId)
  if (server) {
    selectedServer.value = server
    console.log('已选择服务器:', server)
  }
}

// 服务器选项搜索过滤
const filterServerOption = (input: string, option: any) => {
  const serverName = option.label || ''
  return serverName.toLowerCase().indexOf(input.toLowerCase()) >= 0
}

const handleClose = () => {
  void cancelWxFlow()
  resetForm()
  emit('close')
}

const handlePreviousStep = () => {
  if (isAccountPasswordPlatform(selectedChannel.value)) {
    clearAccountPasswordState()
    resetLoginProgress()
    serverList.value = []
    selectedServer.value = null
    serverForm.value.server = undefined
  }
  if (currentStep.value === 'login') {
    if (selectedChannel.value === 3) {
      void cancelWxFlow()
      clearWxState()
    }
    if (isMobileSmsPlatform(selectedChannel.value)) {
      clearMobileSmsState({ keepMobile: true })
      resetLoginProgress()
    }
    currentStep.value = 'channel'
  } else if (currentStep.value === 'account') {
    resetLoginProgress()
    currentStep.value = 'login'
  } else if (currentStep.value === 'server') {
    if (isMobileSmsPlatform(selectedChannel.value)) {
      // 保留选号会话与账号列表，允许用户切换其他掌玩账号重新读取大区
      serverList.value = []
      selectedServer.value = null
      serverForm.value.server = undefined
      currentStep.value = 'account'
    } else {
      currentStep.value = 'login'
    }
  }
}

const handleMainButton = () => {
  console.log('🔘 按钮被点击！')
  console.log('🔍 当前步骤:', currentStep.value)
  console.log('🚀 准备调用 handleNextStep')
  handleNextStep()
}

// 监听isOpen变化
watch(
  () => props.isOpen,
  (isOpen) => {
    if (isOpen) {
      fetchScriptServers()
      // 账号密码为首选入口；抖音只提供转换教程，微信允许扫码。
      selectedChannel.value = 0
    } else {
      resetForm()
    }
  },
)

onBeforeUnmount(() => {
  clearAccountPasswordState()
  clearMobileSmsState()
  resetLoginProgress()
  void cancelWxFlow()
  stopWxPolling()
})

watch(selectedChannel, (channel, previous) => {
  if (channel !== previous) {
    clearAccountPasswordState()
    clearMobileSmsState()
    resetLoginProgress()
  }
})
</script>

<style scoped>
@import './AddAccountModal.css';

.channel-conversion-notice {
  padding: 16px;
  line-height: 1.8;
  overflow-wrap: anywhere;
  background: #f6f8fa;
  border-radius: 8px;
}
.channel-conversion-notice p { margin: 0 0 12px; }
.mobile-sms-code-row {
  display: flex;
  gap: 8px;
  align-items: center;
}
.mobile-sms-code-row .form-input {
  flex: 1;
}
.mobile-sms-send-btn {
  flex-shrink: 0;
  min-width: 112px;
}
.mobile-sms-tip {
  margin: 4px 0 0;
  color: #8c8c8c;
  font-size: 12px;
  line-height: 1.6;
}
.mobile-sms-account-hint {
  margin: 0 0 12px;
  color: #595959;
  font-size: 13px;
}
.mobile-account-list {
  display: flex;
  flex-direction: column;
  gap: 10px;
  width: 100%;
  max-height: 280px;
  overflow-y: auto;
}
.mobile-account-item {
  width: 100%;
  margin: 0 !important;
  padding: 12px 14px;
  border: 1px solid #d9d9d9;
  border-radius: 8px;
  background: #fafafa;
  transition: border-color 0.2s, background 0.2s;
}
.mobile-account-item :deep(.ant-radio + span) {
  flex: 1;
  width: 100%;
}
.mobile-account-card {
  display: flex;
  flex-direction: column;
  gap: 4px;
}
.mobile-account-main {
  display: flex;
  align-items: center;
  gap: 8px;
  flex-wrap: wrap;
}
.mobile-account-name {
  font-weight: 600;
  font-size: 14px;
  color: #262626;
}
.mobile-account-nick {
  font-size: 12px;
  color: #52c41a;
}
.mobile-account-meta {
  font-size: 12px;
  color: #8c8c8c;
}
.mobile-selected-summary {
  margin-bottom: 14px;
  padding: 10px 12px;
  background: #f0f7ff;
  border: 1px solid #bae0ff;
  border-radius: 8px;
  font-size: 13px;
  color: #262626;
}
.mobile-selected-summary-tip {
  color: #8c8c8c;
  font-size: 12px;
}
.wx-error-summary {
  margin: 6px 0 8px;
  color: #ff4d4f;
  font-size: 13px;
  line-height: 1.5;
  word-break: break-word;
}
.wx-scan-options {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  justify-content: center;
  gap: 8px 14px;
  margin-bottom: 10px;
}
.wx-area-selector {
  display: flex;
  align-items: center;
  justify-content: center;
  gap: 6px;
}
.wx-area-label {
  color: #595959;
  font-size: 13px;
  white-space: nowrap;
}
.wx-channel-select {
  width: 150px;
  text-align: left;
}
.wx-area-select {
  width: 195px;
  text-align: left;
}
.wx-proxy-hint {
  margin: -4px 0 10px;
  color: #1677ff;
  font-size: 12px;
  text-align: center;
}
.wx-bind-error-box {
  margin-top: 12px;
}
.wx-error-json-box {
  margin: 10px auto 0;
  max-width: 100%;
  text-align: left;
  border: 1px solid #ffccc7;
  border-radius: 6px;
  background: #fff2f0;
  overflow: hidden;
}
.wx-error-json-title {
  padding: 5px 10px;
  font-size: 12px;
  color: #cf1322;
  background: #ffece8;
  border-bottom: 1px solid #ffccc7;
}
.wx-error-json {
  margin: 0;
  padding: 8px 10px;
  max-height: 180px;
  overflow: auto;
  font-family: Consolas, Monaco, 'Courier New', monospace;
  font-size: 11px;
  line-height: 1.45;
  color: #262626;
  white-space: pre-wrap;
  word-break: break-all;
}
@media (max-width: 480px) {
  .custom-steps :deep(.ant-steps-item) { flex: 1; margin: 0; padding: 0; overflow: visible; }
  .custom-steps :deep(.ant-steps-item-container) { display: flex; flex-direction: column; align-items: center; }
  .custom-steps :deep(.ant-steps-item-icon) { margin: 0 0 4px; }
  .custom-steps :deep(.ant-steps-item-content) { display: block; min-height: 24px; }
  .custom-steps :deep(.ant-steps-item-title) { padding: 0; font-size: 12px; line-height: 20px; white-space: nowrap; }
  .custom-steps :deep(.ant-steps-item-title::after),
  .custom-steps :deep(.ant-steps-item-tail) { display: none; }
}
</style>

<style>
/* 非 scoped 样式确保选中态生效 */
.add-account-modal-antd .ant-radio-wrapper-checked .channel-content {
  border-color: #1890ff !important;
  background: #e6f7ff !important;
  box-shadow: 0 4px 12px rgba(24, 144, 255, 0.2) !important;
}

.add-account-modal-antd .ant-radio-wrapper-checked .channel-icon {
  transform: scale(1.1);
}

.add-account-modal-antd .ant-radio-wrapper-checked .channel-icon-app {
  background: linear-gradient(135deg, #1890ff 0%, #40a9ff 100%) !important;
  transform: scale(1.05);
}

.channel-icon-mobile {
  width: 70px;
  height: 70px;
  background: linear-gradient(135deg, #13c2c2 0%, #36cfc9 100%);
  border-radius: 12px;
  padding: 4px;
  text-align: center;
}

.channel-icon-mobile .account-password-text {
  font-size: 12px;
  line-height: 1.2;
}

.add-account-modal-antd .ant-radio-wrapper-checked .channel-icon-mobile {
  background: linear-gradient(135deg, #08979c 0%, #13c2c2 100%) !important;
  transform: scale(1.05);
}

.add-account-modal-antd .mobile-account-item.ant-radio-wrapper-checked {
  border-color: #1890ff !important;
  background: #e6f7ff !important;
}

.account-password-text {
  color: white;
  font-size: 14px;
  font-weight: 700;
  line-height: 1;
  white-space: nowrap;
}

.add-account-modal-antd .ant-radio-wrapper-checked .app-text {
  color: white !important;
}
</style>
