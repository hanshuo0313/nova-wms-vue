<template>
  <div class="pad-login">
    <div class="pad-login-lang">
      <PadLanguage />
    </div>

    <div class="pad-login-box">
      <div class="pad-login-logo">
        <el-icon :size="38"><Box /></el-icon>
      </div>
      <h2 class="pad-login-title">NOVA WMS</h2>
      <p class="pad-login-sub">PAD 仓储作业端</p>

      <el-form ref="loginRef" :model="form" :rules="rules" class="pad-login-form" @submit.prevent>
        <el-form-item prop="username">
          <el-input
            v-model="form.username"
            size="large"
            placeholder="请输入账号"
            clearable
            autocomplete="username"
            :prefix-icon="User"
            @keyup.enter="handleLogin"
          />
        </el-form-item>
        <el-form-item prop="password">
          <el-input
            v-model="form.password"
            type="password"
            size="large"
            placeholder="请输入密码"
            show-password
            autocomplete="current-password"
            :prefix-icon="Lock"
            @keyup.enter="handleLogin"
          />
        </el-form-item>
        <el-button type="primary" size="large" class="pad-login-btn" :loading="loading" @click="handleLogin">
          登 录
        </el-button>
      </el-form>

      <p class="pad-login-footer">© 2026 Nova-WMS 智能仓储管理系统</p>
    </div>
  </div>
</template>

<script setup name="PadLogin">
import { reactive, ref } from 'vue'
import { useRouter } from 'vue-router'
import { ElMessage } from 'element-plus'
import { Box, Lock, User } from '@element-plus/icons-vue'
import { padLogin } from '@/api/wms/pad'
import { setToken } from '@/utils/auth'
import useUserStore from '@/store/modules/user'
import PadLanguage from '../components/PadLanguage.vue'

const router = useRouter()
const userStore = useUserStore()

const loginRef = ref()
const loading = ref(false)

const form = reactive({
  username: '',
  password: ''
})

const rules = {
  username: [{ required: true, message: '请输入账号', trigger: 'blur' }],
  password: [{ required: true, message: '请输入密码', trigger: 'blur' }]
}

function handleLogin() {
  if (loading.value) {
    return
  }
  loginRef.value?.validate(async (valid) => {
    if (!valid) {
      return
    }
    loading.value = true
    try {
      const res = await padLogin({
        username: form.username.trim(),
        password: form.password
      })
      const token = res?.data?.token
      if (!token) {
        ElMessage.error('登录失败，未获取到登录令牌')
        return
      }
      setToken(token)
      userStore.token = token
      ElMessage.success('登录成功')
      router.replace('/pad/home')
    } catch (e) {
      // 错误提示已由 request 拦截器统一处理
    } finally {
      loading.value = false
    }
  })
}
</script>

<style lang="scss" scoped>
.pad-login {
  position: relative;
  display: flex;
  align-items: center;
  justify-content: center;
  min-height: 100vh;
  padding: 24px;
  background: linear-gradient(160deg, #eef4ff 0%, #f7f9fc 45%, #edf7f2 100%);
}

.pad-login-lang {
  position: absolute;
  top: 16px;
  right: 16px;
  z-index: 10;
}

.pad-login-box {
  width: 100%;
  max-width: 420px;
  padding: 36px 28px 24px;
  background: #fff;
  border-radius: 24px;
  box-shadow: 0 16px 44px rgba(31, 45, 61, 0.1);
}

.pad-login-logo {
  display: flex;
  align-items: center;
  justify-content: center;
  width: 72px;
  height: 72px;
  margin: 0 auto 16px;
  border-radius: 22px;
  background: linear-gradient(135deg, #409eff, #337ecc);
  color: #fff;
}

.pad-login-title {
  margin: 0;
  font-size: 26px;
  font-weight: 700;
  letter-spacing: 2px;
  color: #1f2d3d;
  text-align: center;
}

.pad-login-sub {
  margin: 6px 0 28px;
  color: #909399;
  font-size: 14px;
  text-align: center;
}

.pad-login-form :deep(.el-form-item) {
  margin-bottom: 22px;
}

.pad-login-form :deep(.el-input__wrapper) {
  min-height: 50px;
  border-radius: 12px;
}

.pad-login-form :deep(.el-input__inner) {
  font-size: 16px;
}

.pad-login-btn {
  width: 100%;
  height: 52px;
  margin-top: 4px;
  border-radius: 14px;
  font-size: 17px;
  letter-spacing: 4px;
}

.pad-login-footer {
  margin: 26px 0 0;
  color: #c0c4cc;
  font-size: 12px;
  text-align: center;
}
</style>
